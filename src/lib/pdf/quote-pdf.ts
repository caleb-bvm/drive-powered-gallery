/*
 * A quote as a document to keep, print or sign off: the private page of the
 * client on paper, in the light palette of the site over white, so it reads and
 * prints well. Letter size. Its words are the ones of that page and its letters
 * the face of the site (public/fonts, scripts/mail-fonts.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import en from '../../messages/en.json' with { type: 'json' };
import es from '../../messages/es.json' with { type: 'json' };
import { CHAT, whatsapp, type Contact } from '../email/frame.ts';
import { drawable, fit } from '../email/lettering.ts';
import { lookOf, type SiteUi } from '../interface.ts';
import { rolesOf } from '../m3-scheme.ts';
import { mix } from '../palette.ts';
import { formatDate, formatHours, formatUsd, lineTotal, mergeParts, ON_CAMERA, partLabel, quoteTotals, scaleParts, shares, sumHours } from '../pricing.ts';
import { bi, splitLines, type NoteSnap, type Quote } from '../sales-types.ts';
import { travelLinePlace } from '../travel.ts';

const [W, H, M] = [612, 792, 36];
const INNER = W - M * 2;
const FOOT = 52;
/** Inside a card, and the corners of one: round outside, small where two pieces of the same meet. */
const PAD = 20;
/** Over and under the words of a card. A line of text brings some room of its own under it. */
const [OVER, UNDER] = [15, 11];
const AIR = OVER + UNDER;
const [ROUND, JOINT, SEAM] = [18, 4, 3];

const LABELS = {
  es: { client: 'Para', date: 'Fecha', place: 'Lugar', until: 'Válida hasta', see: 'Ver y aceptar en línea', totalSmall: 'Total (USD, sin IVA)' },
  en: { client: 'For', date: 'Date', place: 'Place', until: 'Valid until', see: 'See and accept online', totalSmall: 'Total (USD, before IVA)' },
};

export interface PdfInput {
  /** The private page; empty while the site has no public address. */
  url: string;
  contact: Contact;
  /** The palette of the site. */
  ui?: SiteUi;
  /** His signature, black on nothing. */
  sign?: Buffer;
}

export const quotePdfName = (q: Pick<Quote, 'number' | 'lang'>) => `${q.lang === 'en' ? 'Quote' : 'Cotizacion'}-${q.number.replace(/[^\w-]/g, '')}.pdf`;

type Face = 'display' | 'text' | 'bold';
interface Style {
  face?: Face;
  size?: number;
  color?: string;
  width?: number;
  align?: 'left' | 'right' | 'center';
  gap?: number;
}

const FILES: Record<Face, string> = { display: 'flex-display.ttf', text: 'flex-400.ttf', bold: 'flex-700.ttf' };

/** A piece of a card, which goes whole in one page. */
interface Piece {
  h: number;
  draw: (y: number) => void;
}

export async function quotePdf(q: Quote, { url, contact, ui, sign }: PdfInput): Promise<Buffer> {
  const c = rolesOf(lookOf(ui), false);
  const [INK, MUTE] = [c['on-surface'], c['on-surface-variant']];
  const L = q.lang;
  const words = (L === 'en' ? en : es).quote as Record<string, string>;
  const units = (L === 'en' ? en : es).units as Record<string, string>;
  const t = (key: string, v: Record<string, string | number> = {}) => words[key].replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
  const own = LABELS[L];
  const label = `${t('eyebrow', { number: q.number })}${q.version > 1 ? ` · ${t('version', { n: q.version })}` : ''}`;

  const doc = new PDFDocument({
    size: [W, H],
    margin: 0,
    bufferPages: true,
    // its own fonts only: the built-in ones need files the server doesn't carry
    font: null as unknown as string,
    lang: L,
    displayTitle: true,
    info: { Title: [q.title.trim(), t('eyebrow', { number: q.number })].filter(Boolean).join(' · '), Author: 'Caleb', Creator: 'Caleb’s Gallery', Producer: 'Caleb’s Gallery' },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((ok, no) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => ok(Buffer.concat(chunks)));
    doc.on('error', no);
  });
  for (const [face, file] of Object.entries(FILES)) doc.registerFont(face, fs.readFileSync(path.join(process.cwd(), 'public', 'fonts', file)));

  /* ---- small tools ------------------------------------------------------- */

  // what the faces can't draw is written without its accent, or left out
  const clean = (s: string) =>
    s
      .split('\n')
      .map((l) => drawable(l.replace(/−/g, '\u2013')))
      .join('\n');
  const set = (s: Style) => doc.font(s.face ?? 'text').fontSize(s.size ?? 10).fillColor(s.color ?? INK);
  const opts = (s: Style) => ({ width: s.width ?? INNER, align: s.align ?? 'left', lineGap: s.gap ?? 2.5 });
  const tall = (text: string, s: Style = {}) => (set(s), doc.heightOfString(clean(text), opts(s)));
  /** Writes and gives back how much it took. */
  const write = (text: string, x: number, y: number, s: Style = {}): number => {
    const h = tall(text, s);
    doc.text(clean(text), x, y, opts(s));
    return h;
  };
  /** A box whose corners are not all alike: the two of the top and the two of the foot. */
  const box = (x: number, y: number, w: number, h: number, top: number, foot: number, fill: string) => {
    const k = 0.5523;
    doc
      .moveTo(x + top, y)
      .lineTo(x + w - top, y)
      .bezierCurveTo(x + w - top + top * k, y, x + w, y + top - top * k, x + w, y + top)
      .lineTo(x + w, y + h - foot)
      .bezierCurveTo(x + w, y + h - foot + foot * k, x + w - foot + foot * k, y + h, x + w - foot, y + h)
      .lineTo(x + foot, y + h)
      .bezierCurveTo(x + foot - foot * k, y + h, x, y + h - foot + foot * k, x, y + h - foot)
      .lineTo(x, y + top)
      .bezierCurveTo(x, y + top - top * k, x + top - top * k, y, x + top, y)
      .fill(fill);
  };
  const tick = (x: number, y: number) => doc.moveTo(x, y + 6.2).lineTo(x + 2.8, y + 9).lineTo(x + 8.4, y + 3.2).lineWidth(1.5).lineCap('round').lineJoin('round').strokeColor(c.primary).stroke();

  let y = 0;
  /** Starts another page when what comes next would not fit in this one. */
  const need = (h: number) => {
    if (y + h <= H - FOOT || y <= M) return;
    doc.addPage();
    y = M;
  };
  const HEADING: Style = { face: 'display', size: 20, gap: 0 };
  const title = (text: string, next = 40) => {
    need(tall(text, HEADING) + next);
    y += write(text, M, y, HEADING) + 10;
  };
  /**
   * A card of pieces. One that doesn't fit goes on in the next page; `hold` pieces
   * of its start stay together, so a name is never left alone at the foot of one.
   */
  const card = (pieces: Piece[], { first = true, last = true, hold = 1, fill = c['surface-container-low'] }: { first?: boolean; last?: boolean; hold?: number; fill?: string } = {}) => {
    need(AIR + pieces.slice(0, hold).reduce((a, p) => a + p.h, 0));
    let at = 0;
    while (at < pieces.length) {
      let [end, h] = [at, 0];
      while (end < pieces.length && (end === at || y + AIR + h + pieces[end].h <= H - FOOT)) h += pieces[end++].h;
      const done = end === pieces.length;
      box(M, y, INNER, h + AIR, at || !first ? JOINT : ROUND, done && last ? ROUND : JOINT, fill);
      let py = y + OVER;
      for (const p of pieces.slice(at, end)) {
        p.draw(py);
        py += p.h;
      }
      y += h + AIR + (done && last ? 0 : SEAM);
      at = end;
      if (!done) {
        doc.addPage();
        y = M;
      }
    }
  };

  /* ---- the head ---------------------------------------------------------- */

  const name = drawable(q.title.trim()) || t('fallbackTitle');
  // a long one goes smaller in two lines before it takes a third, so a short quote stays in one page
  const wideAs = { width: INNER - PAD * 2, track: -18 };
  const two = fit(name, { ...wideAs, max: 2, largest: 58, smallest: 1 });
  const f = two.size >= 32 ? two : fit(name, { ...wideAs, max: 3, largest: 40, smallest: 22 });
  const step = f.size * 1.02;
  const first = M + 66 + f.size * 0.74;
  const last = first + step * (f.lines.length - 1);
  box(M, M, INNER, last + 60 - M, 26, 26, c['primary-container']);
  set({ face: 'bold', size: 14, color: c['on-primary-container'] });
  doc.text('Caleb’s Gallery', M + PAD, M + 33, { baseline: 'alphabetic', lineBreak: false });
  set({ face: 'display', size: f.size, color: c['on-primary-container'] });
  f.lines.forEach((l, i) => doc.text(l, M + PAD - f.size * 0.03, first + step * i, { baseline: 'alphabetic', lineBreak: false, characterSpacing: f.size * -0.018 }));
  set({ face: 'bold', size: 10 });
  const tag = doc.widthOfString(clean(label)) + 24;
  doc.roundedRect(M + PAD, last + 20, tag, 24, 12).fill(c.primary);
  set({ face: 'bold', size: 10, color: c['on-primary'] });
  doc.text(clean(label), M + PAD + 12, last + 35.6, { baseline: 'alphabetic', lineBreak: false, characterSpacing: 0 });
  y = last + 60 + 18;

  /* ---- who, when, where -------------------------------------------------- */

  const facts = [
    [own.client, q.client?.name.trim() ?? ''],
    [own.date, q.eventDate ? formatDate(q.eventDate, L) : ''],
    [own.place, q.place.trim()],
    [own.until, q.validUntil ? formatDate(q.validUntil, L) : ''],
  ].filter(([, v]) => v);
  if (facts.length) {
    const w = (INNER - PAD * 2 - 16 * (facts.length - 1)) / facts.length;
    const hs = facts.map(([k, v], i) => {
      const x = M + PAD + i * (w + 16);
      write(k, x, y, { size: 9, color: MUTE, width: w });
      return write(v, x, y + 14, { face: 'bold', size: 10.5, width: w });
    });
    y += 14 + Math.max(...hs) + 20;
  }

  if (q.message.trim()) {
    const s: Style = { size: 10.5, width: INNER - PAD * 2, gap: 3 };
    // line by line, so that a very long note goes on in the next page
    card(q.message.trim().split('\n').map((l) => ({ h: tall(l || ' ', s), draw: (at) => l && write(l, M + PAD, at, s) })), { fill: c['surface-container'] });
    y += 24;
  }

  /* ---- what it includes --------------------------------------------------- */

  const items = q.lines.filter((l) => l.kind === 'item');
  const discounts = q.lines.filter((l) => l.kind === 'discount');
  title(t('items'), 70);
  const wide = INNER - PAD * 2;
  const left = wide - 124;
  const X = M + PAD;
  items.forEach((l, n) => {
    const total = lineTotal(l);
    const free = total === 0 && travelLinePlace(l.serviceId);
    const unit = units[l.unit];
    const each = l.qty !== 1 || unit ? `${l.qty !== 1 ? t('qty', { qty: l.qty, price: formatUsd(l.unitCents) }) : formatUsd(l.unitCents)}${unit ? ` ${unit}` : ''}` : '';
    const desc = bi(l.descEs, l.descEn, L).trim();
    const has = splitLines(bi(l.includesEs, l.includesEn, L));
    // long lists read in two columns
    const cols = has.length > 4 ? 2 : 1;
    const cw = cols === 2 ? (wide - 20) / 2 : left;
    const bullet: Style = { size: 10, width: cw - 16 };
    const nameS: Style = { face: 'bold', size: 13, width: left };
    const descS: Style = { size: 10, color: MUTE, width: left };
    const priceS: Style = { face: 'bold', size: 13, color: c.primary, width: 116, align: 'right' };
    const label = bi(l.nameEs, l.nameEn, L);
    const pieces: Piece[] = [
      {
        h: Math.max(tall(label, nameS), each ? 32 : 17) + (desc || has.length ? 4 : 0),
        draw: (at) => {
          write(label, X, at, nameS);
          write(free ? ((L === 'en' ? en : es).services as unknown as Record<string, string>).travelFree : formatUsd(total), W - X - 116, at, priceS);
          if (each) write(each, W - X - 116, at + 18, { size: 9, color: MUTE, width: 116, align: 'right' });
        },
      },
    ];
    if (desc) pieces.push({ h: tall(desc, descS) + (has.length ? 8 : 0), draw: (at) => write(desc, X, at, descS) });
    for (let i = 0; i < has.length; i += cols) {
      const row = has.slice(i, i + cols);
      pieces.push({
        h: Math.max(...row.map((x) => tall(x, bullet))) + (i + cols < has.length ? 4 : 0),
        draw: (at) =>
          row.forEach((x, k) => {
            tick(X + k * (cw + 20), at);
            write(x, X + k * (cw + 20) + 16, at, bullet);
          }),
      });
    }
    card(pieces, { first: n === 0, last: n === items.length - 1, hold: desc ? 3 : 2 });
  });
  y += 12;

  /* ---- the total ---------------------------------------------------------- */

  const totals = quoteTotals(q.lines, q.depositPercent);
  const sums: [string, string][] = [];
  if (discounts.length) {
    sums.push([t('subtotal'), formatUsd(totals.subtotal)]);
    for (const d of discounts) sums.push([[bi(d.nameEs, d.nameEn, L), bi(d.descEs, d.descEn, L).trim()].filter(Boolean).join('. '), `−${formatUsd(-lineTotal(d))}`]);
  }
  if (totals.deposit > 0) sums.push([t('deposit', { pct: q.depositPercent }), formatUsd(totals.deposit)], [t('balance'), formatUsd(totals.balance)]);
  const sumW = 270;
  const sumS: Style = { size: 10, color: c['on-primary'], width: sumW - 74 };
  const sumH = sums.map(([k]) => tall(k, sumS) + 6);
  const plate = Math.max(92, sumH.reduce((a, b) => a + b, 0) + 34);
  // under it, in one row: when the date is theirs, and the way to accept it
  const open = q.status !== 'accepted' && q.status !== 'declined';
  const small = open && totals.deposit > 0 ? t('acceptNote', { pct: q.depositPercent }) : '';
  const see: Style = { face: 'bold', size: 11.5, color: c['on-secondary-container'], align: 'center', gap: 0 };
  set(see);
  const seeW = url && open ? doc.widthOfString(own.see) + 48 : 0;
  const smallS: Style = { size: 9.5, color: MUTE, width: seeW ? wide - seeW - 4 : wide };
  const smallH = small ? tall(small, smallS) : 0;
  const row = Math.max(smallH, seeW ? 40 : 0);
  need(plate + (row ? 12 + row : 0));
  box(M, y, INNER, plate, ROUND, ROUND, c.primary);
  const price = formatUsd(totals.total);
  const big = fit(price, { width: 205, max: 1, largest: 40, smallest: 20 }).size;
  const mid = y + plate / 2;
  write(own.totalSmall, M + PAD, mid - 29, { size: 10, color: c['on-primary'], width: 205 });
  write(price, M + PAD, mid - 13, { face: 'display', size: big, color: c['on-primary'], width: 215, gap: 0 });
  let sy = y + (plate - (sumH.reduce((a, b) => a + b, 0) - 6)) / 2;
  sums.forEach(([k, v], i) => {
    const x = W - M - PAD - sumW;
    write(k, x, sy, sumS);
    write(v, x + sumW - 70, sy, { face: 'bold', size: 10, color: c['on-primary'], width: 70, align: 'right' });
    sy += sumH[i];
  });
  y += plate;
  if (row) {
    y += 12;
    if (small) write(small, M + PAD, y + (row - smallH) / 2 + 1, smallS);
    if (seeW) {
      const x = small ? W - M - seeW : M;
      doc.roundedRect(x, y, seeW, 40, 20).fill(c['secondary-container']);
      write(own.see, x, y + 13, { ...see, width: seeW });
      doc.link(x, y, seeW, 40, url);
    }
    y += row;
  }
  y += 24;

  /* ---- the work behind it -------------------------------------------------- */

  const parts = mergeParts(items.map((l) => scaleParts(l.parts, l.qty)));
  const hours = sumHours(parts);
  if (hours > 0) {
    const onCamera = sumHours(parts.filter((p) => ON_CAMERA.has(p.key)));
    const h = (n: number) => formatHours(n, L);
    const cw = (wide - 24) / 2;
    const partS: Style = { size: 10, width: cw - 60 };
    // what it takes, said aloud
    const say = onCamera > 0 ? t('seeMe', { onCamera: h(onCamera), total: h(hours) }) : t('work');
    const sayS: Style = { face: 'display', size: 20, color: c['on-tertiary-container'], width: wide, gap: 0 };
    const ledeS: Style = { size: 10, color: c['on-tertiary-container'], width: wide };
    const sayH = tall(say, sayS) + 8;
    const rows = Array.from({ length: Math.ceil(parts.length / 2) }, (_, i) => parts.slice(i * 2, i * 2 + 2));
    const rowH = rows.map((r) => Math.max(...r.map((p) => tall(partLabel(p, L), partS))) + 6);
    need(sayH + tall(t('seeMeLede'), ledeS) + AIR * 2 + SEAM + 26 + rowH.reduce((a, b) => a + b, 0));
    card(
      [
        { h: sayH, draw: (at) => write(say, X, at, sayS) },
        { h: tall(t('seeMeLede'), ledeS), draw: (at) => write(t('seeMeLede'), X, at, ledeS) },
      ],
      { last: false, hold: 2, fill: c['tertiary-container'] },
    );
    // as on the private page: one colour, in steps
    const shade = (i: number) => mix(c['surface-container-low'], c.primary, [1, 0.5, 0.78, 0.36, 0.9, 0.64, 0.28, 0.44][i % 8]);
    const bar = shares(parts);
    card(
      [
        {
          h: 30,
          draw: (at) => {
            const room = wide - 2 * (bar.length - 1);
            let x = X;
            doc.save().roundedRect(X, at, wide, 16, 7).clip();
            bar.forEach((b, i) => {
              doc.roundedRect(x, at, room * b.share, 16, 2).fill(shade(i));
              x += room * b.share + 2;
            });
            doc.restore();
          },
        },
        ...rows.map((r, n) => ({
          h: rowH[n],
          draw: (at: number) =>
            r.forEach((p, k) => {
              const x = X + k * (cw + 24);
              doc.circle(x + 4.5, at + 6.2, 4.5).fill(shade(n * 2 + k));
              write(partLabel(p, L), x + 16, at, partS);
              write(t('hours', { h: h(p.hours) }), x + cw - 50, at, { face: 'bold', size: 10, width: 50, align: 'right' });
            }),
        })),
      ],
      { first: false, hold: 2 },
    );
    y += 24;
  }

  /* ---- why: each reason once, however many lines share it ------------------- */

  const why = new Map<string, NoteSnap>();
  for (const l of items) for (const n of l.notes) why.set(n.titleEs, n);
  if (why.size) {
    const cw = (wide - 28) / 2;
    const cards = [...why.values()].map((n) => {
      const [a, b] = [bi(n.titleEs, n.titleEn, L), bi(n.textEs, n.textEn, L)];
      const at: Style = { face: 'bold', size: 10.5, width: cw };
      const bt: Style = { size: 9.5, color: MUTE, width: cw };
      return { a, b, at, bt, h: tall(a, at) + 2 + tall(b, bt) };
    });
    const pairs = Array.from({ length: Math.ceil(cards.length / 2) }, (_, i) => cards.slice(i * 2, i * 2 + 2));
    const highest = pairs.map((p) => Math.max(...p.map((x) => x.h)));
    title(t('why'), AIR + highest[0]);
    card(
      pairs.map((pair, n) => ({
        h: highest[n] + (n < pairs.length - 1 ? 14 : 0),
        draw: (at) =>
          pair.forEach((x, k) => {
            const used = write(x.a, X + k * (cw + 28), at, x.at);
            write(x.b, X + k * (cw + 28), at + used + 2, x.bt);
          }),
      })),
    );
  }

  /* ---- the end: his signature alone on the page, or a plain foot ------------- */

  const wa = whatsapp(contact.phone, CHAT[L].quote(q.number));
  const ig = contact.instagram.trim().replace(/^@/, '');
  const ways: [string, string][] = [];
  if (wa) ways.push([`WhatsApp ${contact.phone.trim()}`, wa]);
  if (/^[\w.]+$/.test(ig)) ways.push([`@${ig}`, `https://www.instagram.com/${ig}/`]);

  const { count } = doc.bufferedPageRange();
  const band = 92;
  const signed = y + 8 <= H - band;
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    if (i === count - 1 && signed) {
      const top = H - band;
      if (sign) doc.image(sign, W / 2 - 45, top + 12, { fit: [90, 44], align: 'center', valign: 'center' });
      ways.forEach(([text, href], k) => {
        const s: Style = { size: 10, color: MUTE, width: 190, align: k ? 'right' : 'left' };
        const x = k ? W - M - 190 : M;
        write(text, x, top + 28, s);
        doc.link(x, top + 22, 190, 24, href);
      });
      continue;
    }
    doc.moveTo(M, H - 40).lineTo(W - M, H - 40).lineWidth(0.7).strokeColor(c['outline-variant']).stroke();
    write(`${t('eyebrow', { number: q.number })}${count > 1 ? ` · ${i + 1} / ${count}` : ''}`, M, H - 31, { size: 8.5, color: MUTE, width: 220 });
    write(ways.map(([text]) => text).join(' · '), W - M - 280, H - 31, { size: 8.5, color: MUTE, width: 280, align: 'right' });
  }
  doc.end();
  return done;
}
