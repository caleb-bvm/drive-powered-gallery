import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { albumCodes, getAlbum, linkToken, listAlbums, logEvent } from '@/lib/albums';
import { publishedContent } from '@/lib/content';
import { getDb, schema } from '@/lib/db';
import { deliveryTop, headline, quoteTop, signature, signatureOn } from '@/lib/email/art';
import { deliveryEmail, reminderEmail, type Delivery } from '@/lib/email/delivery';
import { END, HEAD, isEmail, isLocalUrl, TOP, type EmailText } from '@/lib/email/frame';
import { quoteEmail, quoteHead } from '@/lib/email/quote';
import { siteUrl } from '@/lib/settings';
import { coverFocusOf } from '@/lib/focus-store';
import { cleanIcon } from '@/lib/gallery-look';
import { MailError, sendMail, type Attachment, type Picture } from '@/lib/mail';
import type { MailRef, SampleKind } from '@/lib/mail-types';
import { addDays, isExpired, todaySV, type Lang } from '@/lib/pricing';
import { quotePdf, quotePdfName } from '@/lib/pdf/quote-pdf';
import { getQuote, listQuotes, markSent } from '@/lib/quotes';
import { quotePath, type Quote, type QuoteLine } from '@/lib/sales-types';
import { albumIsOpen, type Album } from '@/lib/session';
import { getStore, previewKey } from '@/lib/storage';
import { local } from '@/lib/studio-format';

/*
 * The emails the Studio sends, put together from what is saved: the gallery of
 * an album and a quote. The preview, the test and the real one are the same.
 */

export const NOTE_MAX = 1200;

interface Built extends EmailText {
  /** The address saved for this client. */
  to: string;
  pictures: Picture[];
  /** Documents to keep: the PDF of a quote. */
  files: Attachment[];
  /** Why it can't go to the client yet; a test still can. */
  blocked: string;
}

const NO_ADDRESS = 'This site has no public address yet (Settings, Site address), so the client could not open the gallery. You can send yourself a test.';

async function published() {
  const { contact, ui } = await publishedContent();
  return { contact: { phone: contact.phone, instagram: contact.instagram }, ui };
}
const contact = async () => (await published()).contact;

const pictures = async (top: Promise<Buffer>, { title, tone }: EmailText): Promise<Picture[]> => [
  { cid: TOP, filename: 'calebs-gallery.jpg', content: await top, contentType: 'image/jpeg' },
  { cid: HEAD, filename: 'title.png', content: await headline(title, tone), contentType: 'image/png' },
  { cid: END, filename: 'caleb.png', content: await signatureOn(tone), contentType: 'image/png' },
];

async function coverOf(album: Album) {
  if (!album.coverPhotoId) return null;
  const db = await getDb();
  const [p] = await db.select().from(schema.photos).where(eq(schema.photos.id, album.coverPhotoId));
  if (!p?.previewVersion) return null;
  const key = previewKey(album.id, p.id, 'lg', p.previewVersion);
  const read = async () => (await getStore().get(key))?.body ?? null;
  return { key, focus: await coverFocusOf(album, p), read };
}

async function delivery(album: Album, note: string, lang?: Lang, write = deliveryEmail): Promise<Built> {
  const site = await siteUrl();
  const { client } = await albumCodes(album.id);
  const data: Delivery = {
    lang: lang ?? (album.emailLang === 'en' ? 'en' : 'es'),
    name: album.name,
    eventDate: album.eventDate,
    place: album.place,
    photoCount: album.photoCount,
    code: client ?? '',
    link: album.linkOn ? linkToken(album) : null,
    until: local(album.expiresAt),
    allowZip: album.allowZip,
    note: note.replace(/\r\n/g, '\n').slice(0, NOTE_MAX),
    palette: album.palette,
  };
  const art = deliveryTop({ name: album.name, palette: album.palette, icon: cleanIcon(album.icon), photo: await coverOf(album) });
  const blocked = !client
    ? 'This album has no access code.'
    : album.status === 'processing'
      ? 'The previews are still being made. Send it when the gallery is live.'
      : !albumIsOpen(album)
        ? 'This gallery is not open, so the code would not work.'
        : isLocalUrl(site)
          ? NO_ADDRESS
          : '';
  const mail = write(data, site, await contact());
  return { ...mail, to: album.clientEmail, pictures: await pictures(art, mail), files: [], blocked };
}

/** The quote as a document, the same one that goes with its email. */
export async function pdfOf(q: Quote): Promise<Attachment> {
  const site = await siteUrl();
  const url = isLocalUrl(site) ? '' : `${site}${quotePath(q.token, q.lang)}`;
  const content = await quotePdf(q, { url, ...(await published()), sign: await signature() });
  return { filename: quotePdfName(q), content, contentType: 'application/pdf' };
}

async function quote(q: Quote): Promise<Built> {
  const blocked = q.status !== 'accepted' && isExpired(q.validUntil) ? 'This quote has expired. Move “Valid until” forward and save it first.' : '';
  const { contact, ui } = await published();
  const mail = quoteEmail(q, await siteUrl(), contact, ui);
  return { ...mail, to: q.client?.email.trim() ?? '', pictures: await pictures(quoteTop(quoteHead(q), mail.tone), mail), files: [await pdfOf(q)], blocked };
}

/* ---- examples, for the Email page: the latest real one, or an invented one ---- */

const exampleLine = (nameEs: string, nameEn: string, unitCents: number, includesEs = '', includesEn = ''): QuoteLine => ({ kind: 'item', serviceId: null, nameEs, nameEn, descEs: '', descEn: '', includesEs, includesEn, qty: 1, unitCents, unit: 'flat', parts: [], notes: [] });

async function sample(what: SampleKind, lang: Lang): Promise<Built> {
  if (what !== 'quote') {
    const write = what === 'reminder' ? reminderEmail : deliveryEmail;
    const [latest] = (await listAlbums()).filter((a) => a.status === 'live');
    if (latest) return { ...(await delivery(latest, latest.deliveryNote, lang, write)), to: '' };
    const d: Delivery = { lang, name: 'Sofía & Andrés', eventDate: todaySV(), place: 'Suchitoto', photoCount: 312, code: 'SOFI22', link: null, until: addDays(todaySV(), 90), allowZip: true, note: '', palette: null };
    const mail = write(d, await siteUrl(), await contact());
    return { ...mail, to: '', blocked: '', files: [], pictures: await pictures(deliveryTop({ name: d.name, palette: null, icon: null, photo: null }), mail) };
  }
  const [latest] = await listQuotes();
  const real = latest && (await getQuote(latest.id));
  if (real) return { ...(await quote({ ...real, lang })), to: '' };
  const now = new Date().toISOString();
  const q: Quote = {
    id: '', number: 'Q-2026-001', token: 'ejemplo', client: { id: '', name: 'Ana', phone: '', email: '', lang, notes: '' }, lang, status: 'draft', version: 1,
    title: lang === 'en' ? 'Ana and Luis’s wedding' : 'Boda de Ana y Luis', eventDate: addDays(todaySV(), 60), place: 'Suchitoto', message: '', validUntil: addDays(todaySV(), 15), depositPercent: 25, totalCents: 0,
    sentAt: null, openedAt: null, openCount: 0, acceptedAt: null, createdAt: now, updatedAt: now,
    lines: [exampleLine('Paquete de ejemplo', 'Example package', 30000, 'Cobertura del evento\nGalería privada', 'Coverage of the event\nPrivate gallery'), exampleLine('Traslado', 'Travel', 2000)],
  };
  return { ...(await quote(q)), to: '' };
}

/* ------------------------------------------------------------------------- */

export async function buildMail(ref: MailRef): Promise<Built> {
  if (ref.kind === 'sample') return sample(ref.what === 'quote' || ref.what === 'reminder' ? ref.what : 'delivery', ref.lang === 'en' ? 'en' : 'es');
  if (ref.kind === 'delivery' || ref.kind === 'reminder') {
    const album = await getAlbum(ref.id);
    if (!album) throw new MailError('That album no longer exists.');
    return ref.kind === 'reminder' ? delivery(album, '', undefined, reminderEmail) : delivery(album, String(ref.note ?? ''));
  }
  const q = await getQuote(ref.id);
  if (!q) throw new MailError('That quote no longer exists.');
  return quote(q);
}

/** The message as a page of its own: the pictures inside it, and links that lead nowhere. */
export function asPage(m: Built): string {
  let html = m.html.replace('</style>', 'a{pointer-events:none}</style>');
  for (const p of m.pictures) html = html.replaceAll(`cid:${p.cid}`, `data:${p.contentType};base64,${p.content.toString('base64')}`);
  return html;
}

/** Send it to the client and write down that it went. */
export async function deliver(ref: Exclude<MailRef, { kind: 'sample' }>, rawTo: string): Promise<string> {
  const to = String(rawTo).trim();
  if (!isEmail(to)) throw new MailError('Check the client’s email.');
  const m = await buildMail(ref);
  if (m.blocked) throw new MailError(m.blocked);
  await sendMail({ ...m, to });
  const db = await getDb();
  if (ref.kind === 'delivery') {
    await db.update(schema.albums).set({ clientEmail: to, deliveryNote: String(ref.note ?? '').trim().slice(0, NOTE_MAX), deliveredAt: new Date() }).where(eq(schema.albums.id, ref.id));
    await logEvent(ref.id, 'emailed', to);
  } else if (ref.kind === 'reminder') {
    // sent by hand: the automatic one has nothing left to do for this closing date
    await db.update(schema.albums).set({ remindedFor: sql`${schema.albums.expiresAt}` }).where(eq(schema.albums.id, ref.id));
    await logEvent(ref.id, 'reminded', to);
  } else {
    await markSent(ref.id);
    // a client without an address keeps this one for the next quote
    if (!isEmail(m.to)) {
      const q = await getQuote(ref.id);
      if (q?.client) await db.update(schema.clients).set({ email: to }).where(eq(schema.clients.id, q.client.id));
    }
  }
  return to;
}
