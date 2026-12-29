'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { changeCode, changeLink, close, extend, removeAlbum, retryProcessing, saveDetails, switchReminder, sync } from '@/app/studio/actions';
import { albumState, daysLeft, fmt, local, stateLabel, TZ } from '@/lib/studio-format';
import { categoryLabel, categoryOf, NO_CATEGORY, OTHER, type Category } from '@/lib/categories';
import { deliveryChat, deliveryEmail } from '@/lib/email/delivery';
import { isLocalUrl } from '@/lib/email/frame';
import { accessUrl } from '@/lib/gallery-link';
import { whatsappLink } from '@/lib/pricing';
import type { Focus } from '@/lib/content-types';
import { focusPosition } from '@/lib/site-images';
import { remindAt, reminderState } from '@/lib/reminder';
import type { HeaderId } from '@/lib/gallery-look';
import type { KnownClient } from '@/lib/mail-types';
import { ORIGINAL, paletteName, type NamedPalette, type Palette } from '@/lib/palette';
import { CategoryPicker } from './CategoryPicker';
import { CoverCuts, CoverDialog } from './CoverFrame';
import { GalleryIcon, headerName, iconName, LookPicker, sameLook, type Look } from './LookPicker';
import { PalettePreview, Swatch } from './PalettePicker';
import { CodeField } from './CodeField';
import { PhotoOrder } from './PhotoOrder';
import { MailComposer } from './MailComposer';
import { Card, Choice, Confirm, Dialog, Fields, LANGS, Switch, Text, Wrong } from './form';
import { PhotoChooser } from './photos';
import { useToast } from './Toast';
import { IconLeft } from '@/components/icons';

interface Props {
  siteUrl: string;
  album: {
    id: string;
    name: string;
    eventType: string;
    eventDate: string | null;
    place: string;
    status: string;
    expiresAt: string;
    allowZip: boolean;
    emailLang: string;
    photoCount: number;
    processed: number;
    publishError: string | null;
    driveFolderName: string;
    coverPhotoId: string | null;
    /** the part of it chosen by hand */
    coverFocus: Focus | null;
    customOrder: boolean;
    palette: Palette | null;
    header: HeaderId;
    icon: string | null;
    clientEmail: string;
    deliveryNote: string;
    deliveredAt: string | null;
    reminder: boolean;
    remindedFor: string | null;
  };
  clients: KnownClient[];
  categories: Category[];
  /** the ones albums already have */
  used: Category[];
  palettes: NamedPalette[];
  code: string;
  guestCode: string | null;
  /** The token of the link that opens it without the code. */
  link: string;
  linkOn: boolean;
  counts: { unlocks: number; zips: number; singles: number };
  photos: { id: string; name: string; thumb: string; large: string; w: number; h: number; /** where its subject is */ focus?: Focus; chapter: string; chapterId: string | null }[];
  chapters: { id: string; name: string }[];
  favourites: string[];
  events: { id: number; type: string; detail: string; at: string }[];
}

const EVENT_NAMES: Record<string, string> = {
  unlock: 'Unlocked',
  download: 'Downloaded',
  zip: 'Downloaded ZIP',
  favourite: 'Favourited',
  unfavourite: 'Removed favourite',
  published: 'Published',
  emailed: 'Sent by email',
  reminded: 'Reminder sent',
  reminder_failed: 'Reminder not sent',
  synced: 'Synced from Drive',
  extended: 'Extended',
  reopened: 'Reopened',
  reordered: 'Reordered',
  closed: 'Closed',
  code_changed: 'Code changed',
  link_on: 'Link on',
  link_off: 'Link off',
  link_changed: 'New link',
};

/** The parts of the window of details. */
const PARTS = [
  ['.fields', 'Event'],
  ['.covernow', 'Cover'],
  ['.palgroup', 'Colours'],
  ['.palgroup[aria-label^=Animation]', 'Animation'],
  ['.palgroup[aria-label=Icon]', 'Icon'],
  ['.palside', 'Preview'],
] as const;

const when = (iso: string) => {
  const hm = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const day = local(iso);
  if (day === local(new Date())) return `Today, ${hm}`;
  if (day === local(new Date(Date.now() - 864e5))) return `Yesterday, ${hm}`;
  return `${fmt(day).replace(/ \d{4}$/, '')}, ${hm}`;
};

export function AlbumDetail({ siteUrl, album: a, clients, categories, used, palettes, code, guestCode, link, linkOn, counts, photos, chapters, favourites, events }: Props) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState<null | 'rotate' | 'link' | 'revoke' | 'guest' | 'delete' | 'edit'>(null);
  const [newCode, setNewCode] = useState('');
  const [newOk, setNewOk] = useState(false);
  const [error, setError] = useState('');
  const fresh = () => ({ name: a.name, eventType: a.eventType, eventDate: a.eventDate ?? '', place: a.place, coverPhotoId: a.coverPhotoId, coverFocus: a.coverFocus, allowZip: a.allowZip, emailLang: a.emailLang });
  const [edit, setEdit] = useState(fresh);
  const worn: Look = { palette: a.palette ?? ORIGINAL, header: a.header, icon: a.icon };
  const [look, setLook] = useState<Look>(worn);
  const [choosing, setChoosing] = useState(false);
  const [framing, setFraming] = useState(false);
  const edited = JSON.stringify(edit) !== JSON.stringify(fresh()) || !sameLook(look, worn);
  /** A photo as the cover, showing the part chosen by hand or else its subject. */
  const asCover = (id: string | null, focus: Focus | null) => {
    const p = photos.find((x) => x.id === id);
    return p && { name: p.name, thumb: p.thumb, img: { src: p.large, w: p.w, h: p.h, focus: focus ?? p.focus } };
  };
  const cover = asCover(a.coverPhotoId, a.coverFocus);
  const s = albumState(a);
  const favPhotos = favourites.map((id) => photos.find((p) => p.id === id)).filter((p): p is Props['photos'][number] => !!p);
  const [mailing, setMailing] = useState<false | 'delivery' | 'reminder'>(false);
  const remind = reminderState(a);
  const day = (d: Date) => fmt(d).replace(/ \d{4}$/, '');
  const reminderNote = {
    off: 'The client gets no reminder.',
    closed: 'The gallery is closed.',
    sent: `Sent. Closes on ${day(new Date(a.expiresAt))}. If you extend the gallery, another one goes for the new date.`,
    undelivered: 'Goes 7 days before it closes, once you have sent the gallery by email.',
    late: 'Not needed: you sent the gallery in its last week, with its closing date.',
    waiting: isLocalUrl(siteUrl) ? 'Waits until this site has a public address.' : remindAt(a.expiresAt) > new Date() ? `Goes on ${day(remindAt(a.expiresAt))} to ${a.clientEmail}.` : `Goes the next time it is between 8:00 and 19:00, to ${a.clientEmail}.`,
  }[remind];
  const message = { ...a, lang: a.emailLang === 'en' ? ('en' as const) : ('es' as const), until: local(a.expiresAt), code, link: linkOn ? link : null, note: a.deliveryNote };
  const text = () => deliveryEmail(message, siteUrl, { phone: '', instagram: '' }).text;
  const url = accessUrl(siteUrl, message.lang, link);
  const away = isLocalUrl(siteUrl);

  // While previews are being made, refresh every few seconds
  useEffect(() => {
    if (a.status !== 'processing') return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [a.status, router]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, done: string | ((r: Record<string, unknown>) => string)) =>
    start(async () => {
      setError('');
      const r = await fn();
      if (!r.ok) return setError(r.error ?? 'Something went wrong.');
      setAsk(null);
      setNewCode('');
      toast(typeof done === 'string' ? done : done(r));
      router.refresh();
    });

  const copy = (text: string, label: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${label} copied`),
      () => toast('Select and copy it manually'),
    );

  const askFor = (what: typeof ask) => (setError(''), setNewCode(''), setNewOk(false), setAsk(what));
  const no = () => setAsk(null);
  const openEdit = () => (setEdit(fresh()), setLook(worn), askFor('edit'));
  const saveEdit = () => run(() => saveDetails(a.id, { ...edit, ...look }), 'Details saved. The client sees them the next time the gallery loads');
  const coverNow = asCover(edit.coverPhotoId, edit.coverFocus);

  return (
    <main className="gut">
      <Link className="back" href="/studio">
        <IconLeft />
        All albums
      </Link>
      <div className="head">
        <div>
          <h1>{a.name}</h1>
          <p>
            {categoryLabel(a.eventType, 'en', categories)}
            {a.eventDate ? `, ${fmt(a.eventDate)}` : ''}
            {a.place ? `. ${a.place}` : ''}. <span className={`lamp${s === 'live' ? ' on' : s === 'closed' ? '' : ' half'}`}>{stateLabel(a)}</span>
          </p>
        </div>
        <div className="acts">
          <button className="pill" disabled={pending} onClick={() => run(() => sync(a.id), (r) => `Drive checked: ${r.added} new, ${r.removed} removed, ${r.changed} updated`)}>
            Sync from Drive
          </button>
          <a className="pill solid" href={`/access#${code}`} target="_blank" rel="noopener">
            Open as client
          </a>
        </div>
      </div>
      {error && !ask && (
        <div className="err alert" role="alert">
          <span>{error}</span>
          <button className="copy" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      <div className="dgrid">
        <div>
          {(s === 'processing' || s === 'error') && (
            <Card title={s === 'processing' ? 'Making previews' : 'Needs attention'}>
              <div className="prog">
                <i style={{ width: `${Math.round((a.processed / Math.max(1, a.photoCount)) * 100)}%` }} />
              </div>
              <div className="row small">
                <span>
                  {a.processed} of {a.photoCount} photos from &quot;{a.driveFolderName}&quot;
                </span>
              </div>
              {a.publishError && <p className="err">{a.publishError}</p>}
              {s === 'error' && (
                <button className="pill start" disabled={pending} onClick={() => run(() => retryProcessing(a.id), 'Retrying the failed photos')}>
                  Retry
                </button>
              )}
            </Card>
          )}
          <div className="figs">
            {[
              [a.photoCount, 'photos'],
              [counts.unlocks, 'unlocks'],
              [counts.zips, 'ZIP downloads'],
              [counts.singles, 'single downloads'],
              [favourites.length, 'favourites'],
            ].map(([v, l]) => (
              <div key={l}>
                <b>{v}</b>
                <span>{l}</span>
              </div>
            ))}
          </div>
          <Card
            title="Details"
            aside={
              <button type="button" className="pill" onClick={openEdit}>
                Edit
              </button>
            }
          >
            <div className="covernow">
              {cover && <CoverCuts img={cover.img} label="Edit the details" onPress={openEdit} />}
              <div>
                <div className="palnow">
                  <GalleryIcon icon={worn.icon} palette={worn.palette} />
                  <Swatch colors={worn.palette} />
                  <span>
                    {paletteName(worn.palette, palettes)} · {headerName(worn.header)} · {iconName(worn.icon)}
                  </span>
                </div>
                <span className="small">
                  Drive folder &quot;{a.driveFolderName}&quot;. Emails in {a.emailLang === 'en' ? 'English' : 'Spanish'}. {a.allowZip ? 'ZIP downloads on.' : 'ZIP downloads off.'}
                </span>
              </div>
            </div>
          </Card>
          <PhotoOrder albumId={a.id} photos={photos} chapters={chapters} custom={a.customOrder} toast={toast} />
          <Card
            title="Client favourites"
            hint="Useful for prints or an album layout."
            aside={
              <button type="button" className="pill" disabled={!favPhotos.length} onClick={() => copy(favPhotos.map((p) => p.name).join('\n'), 'File names')}>
                Copy file names
              </button>
            }
          >
            {favPhotos.length ? (
              <div className="shots">
                {favPhotos.map((p) => (
                  <div key={p.id} className="cell">
                    <div className="shot">
                      <img src={p.thumb} alt="" loading="lazy" />
                    </div>
                    <span className="cname small">{p.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="small">No favourites yet.</p>
            )}
          </Card>
          <Card title="Activity">
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>What</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td className="t">{when(e.at)}</td>
                      <td>{EVENT_NAMES[e.type] ?? e.type}</td>
                      <td>{e.detail}</td>
                    </tr>
                  ))}
                  {!events.length && (
                    <tr>
                      <td colSpan={3} className="small">
                        Nothing yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="dside">
          <Card dark title="Access code">
            <div className="codebox">
              <span className="code" style={{ textDecoration: s === 'closed' ? 'line-through' : 'none' }}>
                {code}
              </span>
              <button type="button" className="copy" onClick={() => copy(code, 'Code')}>
                Copy
              </button>
            </div>
            <p className="small">
              {s === 'closed'
                ? `Closed. The code no longer works. Reopen to give access until ${fmt(new Date(Date.now() + 30 * 864e5))}.`
                : `Works until ${fmt(a.expiresAt)}, ${daysLeft(a.expiresAt)} days from today.`}
            </p>
            <div className="acts">
              <button type="button" className="pill" disabled={pending} onClick={() => run(() => extend(a.id, 30), s === 'closed' ? 'Gallery reopened for 30 days' : 'Extended 30 days')}>
                {s === 'closed' ? 'Reopen for 30 days' : 'Extend 30 days'}
              </button>
              <button type="button" className="pill quiet" onClick={() => askFor('rotate')}>
                Change code
              </button>
              <button type="button" className="pill quiet" disabled={s === 'closed'} onClick={() => askFor('revoke')}>
                Close gallery
              </button>
            </div>
            {ask === 'rotate' && (
              <Confirm yes="Save new code" ready={newOk} pending={pending} error={error} onNo={no} onYes={() => run(() => changeCode(a.id, 'client', newCode), 'Code changed. The old one no longer works')}>
                <p>The current code stops working on every device that used it. Send the client the new one.</p>
                <CodeField
                  id="rcode"
                  label="New code"
                  albumId={a.id}
                  idle="6 letters or numbers."
                  value={newCode}
                  onChange={(v, st) => {
                    setNewCode(v);
                    setNewOk(st.ok);
                  }}
                />
              </Confirm>
            )}
            {ask === 'revoke' && (
              <Confirm yes="Close it" pending={pending} error={error} onNo={no} onYes={() => run(() => close(a.id), 'Gallery closed')}>
                <p>The client loses access right away. Photos stay in Drive and you can reopen it later.</p>
              </Confirm>
            )}
            <div className="group">
              <div className="row">
                <span className="lbl">Guest code, only to look</span>
                {guestCode ? (
                  <span className="acts">
                    <span className="code">{guestCode}</span>
                    <button type="button" className="copy" onClick={() => copy(guestCode, 'Guest code')}>
                      Copy
                    </button>
                  </span>
                ) : (
                  <span className="small">None</span>
                )}
              </div>
              <div className="acts">
                <button type="button" className="pill quiet" onClick={() => askFor('guest')}>
                  {guestCode ? 'Change guest code' : 'Add guest code'}
                </button>
                {guestCode && (
                  <button type="button" className="pill quiet" disabled={pending} onClick={() => run(() => changeCode(a.id, 'guest', null), 'Guest code removed')}>
                    Remove
                  </button>
                )}
              </div>
              {ask === 'guest' && (
                <Confirm yes="Save guest code" ready={newOk && newCode !== code} pending={pending} error={error} onNo={no} onYes={() => run(() => changeCode(a.id, 'guest', newCode), 'Guest code saved')}>
                  <p>Guests can look and heart favourites, but not download.</p>
                  <CodeField
                    id="gcode"
                    label="Guest code"
                    albumId={a.id}
                    idle="6 letters or numbers."
                    bad={newCode && newCode === code ? 'Use a different code from the client’s.' : undefined}
                    value={newCode}
                    onChange={(v, st) => {
                      setNewCode(v);
                      setNewOk(st.ok);
                    }}
                  />
                </Confirm>
              )}
            </div>
          </Card>

          <Card dark title="Access link">
            <Switch
              label="Opens without the code"
              hint={linkOn ? 'Whoever has this link gets in as the client and can download. It ends with the gallery, like the code.' : 'Off. Clients get in with the code.'}
              on={linkOn}
              disabled={pending || s === 'closed'}
              set={(on) => run(() => changeLink(a.id, on ? 'on' : 'off'), on ? 'Link on' : 'Link off. The code still works')}
            />
            {linkOn && <p className="linkurl">{url}</p>}
            {linkOn && away && <p className="small">This site has no public address yet (SITE_URL in deploy/.env), so the link only opens on this computer.</p>}
            <div className="acts">
              {linkOn && (
                <>
                  <button type="button" className="pill" disabled={s === 'closed'} onClick={() => copy(url, 'Link')}>
                    Copy link
                  </button>
                  <a className="pill" aria-disabled={away || s !== 'live'} href={away || s !== 'live' ? undefined : whatsappLink('', deliveryChat(message, siteUrl))} target="_blank" rel="noopener noreferrer">
                    WhatsApp
                  </a>
                </>
              )}
              <button type="button" className="pill quiet" disabled={s === 'closed'} onClick={() => askFor('link')}>
                New link
              </button>
            </div>
            {ask === 'link' && (
              <Confirm yes="Make a new link" pending={pending} error={error} onNo={no} onYes={() => run(() => changeLink(a.id, 'new'), 'New link ready. The old one no longer works')}>
                <p>The current link stops working, also in the emails you already sent, and whoever came in with it has to open the new one. The code stays the same.</p>
              </Confirm>
            )}
          </Card>

          <Card title="Delivery" aside={<span className={`lamp${a.deliveredAt ? ' done' : ' half'}`}>{a.deliveredAt ? 'Sent' : 'Not sent yet'}</span>}>
            <p className="small">{a.deliveredAt ? `${when(a.deliveredAt)}, to ${a.clientEmail}.` : 'The code, the link and the cover, in the colours of this gallery.'}</p>
            <div className="acts">
              <button type="button" className={`pill${a.deliveredAt ? '' : ' solid'}`} disabled={s === 'closed' || s === 'processing'} onClick={() => setMailing('delivery')}>
                {a.deliveredAt ? 'Send again' : 'Send by email'}
              </button>
              <button type="button" className="pill quiet" onClick={() => copy(text(), 'Message')}>
                Copy as text
              </button>
            </div>
            <div className="group">
              <Switch label="Reminder before it closes" hint={reminderNote} on={a.reminder} disabled={pending || s === 'closed'} set={(on) => run(() => switchReminder(a.id, on), on ? 'Reminder on' : 'Reminder off')} />
              <div className="acts">
                <button type="button" className="pill quiet" disabled={s === 'closed' || s === 'processing'} onClick={() => setMailing('reminder')}>
                  See or send it now
                </button>
              </div>
            </div>
          </Card>

          <Card title="Delete album" hint="Takes the album and its codes off the site. Your photos in Drive stay.">
            {ask === 'delete' ? (
              <Confirm
                yes="Delete it"
                pending={pending}
                error={error}
                onNo={no}
                onYes={() =>
                  start(async () => {
                    const r = await removeAlbum(a.id);
                    if (!r.ok) return setError(r.error);
                    router.push('/studio');
                  })
                }
              >
                <p>Its previews, favourites and activity are deleted too. This can’t be undone.</p>
              </Confirm>
            ) : (
              <div className="acts">
                <button type="button" className="pill quiet" onClick={() => askFor('delete')}>
                  Delete
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {ask === 'edit' && (
        <Dialog
          title="Details"
          size="wide"
          dirty={edited}
          onSave={saveEdit}
          onClose={no}
          foot={
            <>
              <Wrong>{error}</Wrong>
              <span className="small">{edited ? 'Unsaved' : 'As the client sees it now'}</span>
              <button type="button" className="pill solid" disabled={pending || !edited || !edit.name.trim()} onClick={saveEdit}>
                {pending ? 'Saving…' : 'Save details'}
              </button>
            </>
          }
        >
          {/* a long way down on a phone: each part is one press away */}
          <nav className="jump" aria-label="Parts of the details">
            {PARTS.map(([where, name]) => (
              <button key={where} type="button" className="copy" onClick={(e) => e.currentTarget.closest('.dbody')?.querySelector(where)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
                {name}
              </button>
            ))}
          </nav>
          <div className="palwork">
          <div className="looks">
          <Fields>
            <Text size="full" id="enm" label="Names" value={edit.name} maxLength={60} onChange={(name) => setEdit({ ...edit, name })} />
            <CategoryPicker id="eev" value={categoryOf(edit.eventType, categories)} categories={categories} used={used} none={NO_CATEGORY} onPick={(c) => setEdit({ ...edit, eventType: c.id ?? OTHER.id })} />
            <Text label="Date" type="date" value={edit.eventDate} onChange={(eventDate) => setEdit({ ...edit, eventDate })} />
            <Text label="Place" tag="optional" eg="Suchitoto, El Salvador" value={edit.place} maxLength={80} onChange={(place) => setEdit({ ...edit, place })} />
            <Choice label="Language of the emails" options={LANGS} value={edit.emailLang === 'en' ? 'en' : 'es'} onChange={(emailLang) => setEdit({ ...edit, emailLang })} />
            <Switch label="Download all" hint="The whole gallery as ZIP files of about 2 GB." on={edit.allowZip} set={(allowZip) => setEdit({ ...edit, allowZip })} />
          </Fields>
          <div className="covernow">
            <span className="lbl">Cover</span>
            {coverNow && <CoverCuts img={coverNow.img} onPress={() => setFraming(true)} />}
            <div>
              <span className="small">{coverNow?.name ?? 'None'}</span>
              {coverNow && (
                <button type="button" className="pill" onClick={() => setFraming(true)}>
                  Choose what shows
                </button>
              )}
              <button type="button" className="pill quiet" disabled={!photos.length} onClick={() => setChoosing(true)}>
                Choose another
              </button>
            </div>
          </div>
          <LookPicker value={look} onChange={setLook} name={edit.name} saved={palettes} toast={toast} />
          </div>
          <div className="palside">
            <PalettePreview
              colors={look.palette}
              name={edit.name}
              photo={coverNow?.thumb}
              photoAt={coverNow && focusPosition(coverNow.img)}
              header={look.header}
              icon={<GalleryIcon icon={look.icon} palette={look.palette} />}
              line={[edit.place.trim(), `${a.photoCount} photographs`].filter(Boolean).join('. ')}
            />
          </div>
          </div>
          {choosing && <PhotoChooser title="Choose the cover" photos={photos} value={edit.coverPhotoId} onPick={(coverPhotoId) => setEdit((e) => (coverPhotoId === e.coverPhotoId ? e : { ...e, coverPhotoId, coverFocus: coverPhotoId === a.coverPhotoId ? a.coverFocus : null }))} onClose={() => setChoosing(false)} />}
          {framing && coverNow && <CoverDialog img={coverNow.img} onFocus={(coverFocus) => setEdit((e) => ({ ...e, coverFocus }))} onAuto={edit.coverFocus ? () => setEdit((e) => ({ ...e, coverFocus: null })) : undefined} onClose={() => setFraming(false)} />}
        </Dialog>
      )}

      {mailing && (
        <MailComposer
          key={mailing}
          target={mailing === 'reminder' ? { kind: 'reminder', id: a.id } : { kind: 'delivery', id: a.id, note: a.deliveryNote }}
          to={a.clientEmail}
          clients={clients}
          onClose={() => setMailing(false)}
          onSent={(to) => {
            setMailing(false);
            toast(`Sent to ${to}`);
            router.refresh();
          }}
        />
      )}
      {Toast}
    </main>
  );
}
