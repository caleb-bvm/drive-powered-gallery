/*
 * A quote as a document to keep, print or sign off: a black head like the
 * site's, and everything it includes in black on white, so it reads and prints
 * well. Letter size. The words are the ones of the client's private page.
 * The letters in assets/fonts are the site's two faces, latin only.
 */
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import en from '../../messages/en.json' with { type: 'json' };
import es from '../../messages/es.json' with { type: 'json' };
import { whatsapp, type Contact } from '../email/frame.ts';
import { drawable, fit } from '../email/lettering.ts';
import { formatDate, formatHours, formatUsd, lineTotal, mergeParts, ON_CAMERA, partLabel, quoteTotals, scaleParts, shares, sumHours } from '../pricing.ts';
import { bi, splitLines, type NoteSnap, type Quote } from '../sales-types.ts';
import { travelLinePlace } from '../travel.ts';

const [W, H, M] = [612, 792, 48];
const INNER = W - M * 2;
const FOOT = 52;
const [BLACK, RED, INK, MUTE, LINE, BONE, ASH] = ['#0c0b0b', '#c9180e', '#141312', '#5a5855', '#d5d3ce', '#f1f0ec', '#b5b2ad'];
/** As on the private page: where the hours go. */
const SHADES = ['#c9180e', '#141312', '#e4746a', '#8b8884', '#7d0f08', '#c4c1bb', '#f0aca5'];
const STAR = 'M50 0 52.49 43.99 69.09 30.91 56.01 47.51 100 50 56.01 52.49 69.09 69.09 52.49 56.01 50 100 47.51 56.01 30.91 69.09 43.99 52.49 0 50 43.99 47.51 30.91 30.91 47.51 43.99Z';

const LABELS = {
  es: { client: 'Para', date: 'Fecha', place: 'Lugar', until: 'Válida hasta', see: 'Ver y aceptar en línea', totalSmall: 'Total (USD, sin IVA)' },
  en: { client: 'For', date: 'Date', place: 'Place', until: 'Valid until', see: 'See and accept online', totalSmall: 'Total (USD, before IVA)' },
};

export interface PdfArt {
  /** Film grain on black, W by `high` points. */
  film?: (high: number) => Promise<Buffer>;
  /** His signature, white on nothing. */
  sign?: Buffer;
}

export interface PdfInput {
  /** The private page; empty while the site has no public address. */
  url: string;
  contact: Contact;
  art?: PdfArt;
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

const FILES: Record<Face, string> = { display: 'Imbue-Display.ttf', text: 'Archivo-Regular.ttf', bold: 'Archivo-Bold.ttf' };

export async function quotePdf(q: Quote, { url, contact, art = {} }: PdfInput): Promise<Buffer> {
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
  for (const [face, file] of Object.entries(FILES)) doc.registerFont(face, fs.readFileSync(path.join(process.cwd(), 'assets', 'fonts', file)));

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
  const star = (cx: number, cy: number, size: number, color: string) => {
    doc.save().translate(cx - size / 2, cy - size / 2).scale(size / 100).path(STAR).fill(color).restore();
  };
  const rule = (y: number, color = LINE) => doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.7).strokeColor(color).stroke();
  const black = async (y: number, h: number) => {
    doc.rect(0, y, W, h).fill(BLACK);
    if (art.film) doc.image(await art.film(h), 0, y, { width: W, height: h });
  };

  let y = 0;
  /** Starts another page when what comes next would not fit in this one. */
  const need = (h: number) => {
    if (y + h <= H - FOOT || y <= M) return;
    doc.addPage();
    y = M;
  };
  const title = (text: string, next = 40) => {
    need(tall(text, { face: 'display', size: 27, gap: 0 }) + next);
    y += write(text, M, y, { face: 'display', size: 27, color: RED, gap: 0 }) + 10;
  };

  /* ---- the head ---------------------------------------------------------- */

  const name = drawable(q.title.trim()) || t('fallbackTitle');
  const f = fit(name, { width: 440, max: 3, largest: 88, smallest: 34, track: -14 });
  const step = f.size * 0.92;
  const first = 92 + f.size * 0.72;
  const last = first + step * (f.lines.length - 1);
  const head = last + 58;
  await black(0, head);
  doc.save().rect(0, 0, W, head).clip();
  star(W - 62, head - 24, 210, RED);
  doc.restore();
  star(M + 8, 34, 17, RED);
  set({ face: 'display', size: 25, color: BONE });
  doc.text('Caleb’s Gallery', M + 24, 42, { baseline: 'alphabetic', lineBreak: false });
  set({ face: 'display', size: f.size, color: BONE });
  f.lines.forEach((l, i) => doc.text(l, M, first + step * i, { baseline: 'alphabetic', lineBreak: false, characterSpacing: f.size * -0.014 }));
  set({ size: 11, color: BONE });
  doc.text(clean(label), M, last + 32, { baseline: 'alphabetic', lineBreak: false, characterSpacing: 0 });
  y = head + 26;

  /* ---- who, when, where -------------------------------------------------- */

  const facts = [
    [own.client, q.client?.name.trim() ?? ''],
    [own.date, q.eventDate ? formatDate(q.eventDate, L) : ''],
    [own.place, q.place.trim()],
    [own.until, q.validUntil ? formatDate(q.validUntil, L) : ''],
  ].filter(([, v]) => v);
  if (facts.length) {
    const w = (INNER - 16 * (facts.length - 1)) / facts.length;
    const hs = facts.map(([k, v], i) => {
      const x = M + i * (w + 16);
      write(k, x, y, { size: 9, color: MUTE, width: w });
      return write(v, x, y + 14, { face: 'bold', size: 10.5, width: w });
    });
    y += 14 + Math.max(...hs) + 20;
  }

  if (q.message.trim()) {
    const s: Style = { size: 10.5, width: INNER - 32, gap: 3 };
    const h = tall(q.message.trim(), s) + 24;
    need(h);
    // a very long note runs over the pages without its box
    if (h < H - M - FOOT) doc.roundedRect(M, y, INNER, h, 8).lineWidth(0.8).strokeColor(LINE).stroke();
    write(q.message.trim(), M + 16, y + 13, s);
    y += h + 24;
  }

  /* ---- what it includes --------------------------------------------------- */

  const items = q.lines.filter((l) => l.kind === 'item');
  const discounts = q.lines.filter((l) => l.kind === 'discount');
  title(t('items'), 70);
  const left = INNER - 130;
  for (const l of items) {
    const total = lineTotal(l);
    const free = total === 0 && travelLinePlace(l.serviceId);
    const unit = units[l.unit];
    const each = l.qty !== 1 || unit ? `${l.qty !== 1 ? t('qty', { qty: l.qty, price: formatUsd(l.unitCents) }) : formatUsd(l.unitCents)}${unit ? ` ${unit}` : ''}` : '';
    const desc = bi(l.descEs, l.descEn, L).trim();
    const has = splitLines(bi(l.includesEs, l.includesEn, L));
    // long lists read in two columns
    const cols = has.length > 4 ? 2 : 1;
    const cw = cols === 2 ? (INNER - 20) / 2 : left;
    const bullet: Style = { size: 10, width: cw - 12, color: INK };
    const rows: string[][] = [];
    for (let i = 0; i < has.length; i += cols) rows.push(has.slice(i, i + cols));
    const rowH = rows.map((r) => Math.max(...r.map((x) => tall(x, bullet))) + 3);
    const nameS: Style = { face: 'bold', size: 12.5, width: left };
    const descS: Style = { size: 10, color: MUTE, width: left };
    const label = bi(l.nameEs, l.nameEn, L);
    const topH = Math.max(tall(label, nameS), each ? 34 : 20);
    const descH = desc ? tall(desc, descS) + 4 : 0;
    // the name never stays alone at the foot of a page
    need(12 + topH + descH + (rowH[0] ?? 0) + (rowH[1] ?? 0));
    rule(y);
    y += 12;
    write(label, M, y, nameS);
    write(free ? ((L === 'en' ? en : es).services as unknown as Record<string, string>).travelFree : formatUsd(total), W - M - 124, y, { face: 'bold', size: 12.5, width: 124, align: 'right' });
    if (each) write(each, W - M - 124, y + 17, { size: 9, color: MUTE, width: 124, align: 'right' });
    y += topH + 2;
    if (desc) y += write(desc, M, y, descS) + 4;
    rows.forEach((r, i) => {
      need(rowH[i]);
      r.forEach((x, k) => {
        const at = M + k * (cw + 20);
        doc.circle(at + 2.5, y + 5.5, 1.6).fill(RED);
        write(x, at + 12, y, bullet);
      });
      y += rowH[i];
    });
    y += 10;
  }

  /* ---- the total ---------------------------------------------------------- */

  const totals = quoteTotals(q.lines, q.depositPercent);
  const sums: [string, string][] = [];
  if (discounts.length) {
    sums.push([t('subtotal'), formatUsd(totals.subtotal)]);
    for (const d of discounts) sums.push([[bi(d.nameEs, d.nameEn, L), bi(d.descEs, d.descEn, L).trim()].filter(Boolean).join('. '), `−${formatUsd(-lineTotal(d))}`]);
  }
  if (totals.deposit > 0) sums.push([t('deposit', { pct: q.depositPercent }), formatUsd(totals.deposit)], [t('balance'), formatUsd(totals.balance)]);
  const sumW = 290;
  const sumS: Style = { size: 10, color: BONE, width: sumW - 74 };
  const sumH = sums.map(([k]) => tall(k, sumS) + 6);
  const plate = Math.max(92, sumH.reduce((a, b) => a + b, 0) + 34);
  need(plate + 8);
  y += 4;
  doc.roundedRect(M, y, INNER, plate, 10).fill(BLACK);
  write(own.totalSmall, M + 20, y + 18, { size: 10, color: ASH, width: 180 });
  write(formatUsd(totals.total), M + 20, y + 32, { face: 'display', size: 46, color: BONE, width: 185, gap: 0 });
  let sy = y + (plate - (sumH.reduce((a, b) => a + b, 0) - 6)) / 2;
  sums.forEach(([k, v], i) => {
    const x = W - M - 20 - sumW;
    write(k, x, sy, sumS);
    write(v, x + sumW - 70, sy, { face: 'bold', size: 10, color: BONE, width: 70, align: 'right' });
    sy += sumH[i];
  });
  y += plate + 14;

  const open = q.status !== 'accepted' && q.status !== 'declined';
  const small = open && totals.deposit > 0 ? t('acceptNote', { pct: q.depositPercent }) : '';
  const smallS: Style = { size: 9.5, color: MUTE };
  need((small ? tall(small, smallS) + 14 : 0) + (url && open ? 34 : 0));
  if (small) y += write(small, M, y, smallS) + 14;
  if (url && open) {
    set({ face: 'bold', size: 11.5 });
    const w = doc.widthOfString(own.see) + 44;
    doc.roundedRect(M, y, w, 34, 17).fill(RED);
    write(own.see, M, y + 10.5, { face: 'bold', size: 11.5, color: '#ffffff', width: w, align: 'center', gap: 0 });
    doc.link(M, y, w, 34, url);
    y += 34 + 14;
  }
  y += 14;

  /* ---- the work behind it -------------------------------------------------- */

  const parts = mergeParts(items.map((l) => scaleParts(l.parts, l.qty)));
  const hours = sumHours(parts);
  if (hours > 0) {
    const onCamera = sumHours(parts.filter((p) => ON_CAMERA.has(p.key)));
    const h = (n: number) => formatHours(n, L);
    const cw = (INNER - 24) / 2;
    const partS: Style = { size: 10, width: cw - 60 };
    const rowsH: number[] = [];
    parts.forEach((p, i) => (rowsH[i >> 1] = Math.max(rowsH[i >> 1] ?? 0, tall(partLabel(p, L), partS) + 4)));
    const below = rowsH.reduce((a, b) => a + b, 0);
    const block = tall(t('seeMeLede'), { size: 10 }) + 34 + below;
    title(onCamera > 0 ? t('seeMe', { onCamera: h(onCamera), total: h(hours) }) : t('work'), block);
    y += write(t('seeMeLede'), M, y, { size: 10, color: MUTE }) + 10;
    let x = M;
    const bar = shares(parts);
    doc.save().roundedRect(M, y, INNER, 12, 6).clip();
    bar.forEach((b, i) => {
      doc.rect(x, y, INNER * b.share + 0.5, 12).fill(SHADES[i % SHADES.length]);
      x += INNER * b.share;
    });
    doc.restore();
    y += 22;
    parts.forEach((p, i) => {
      const at = M + (i % 2) * (cw + 24);
      const row = y + rowsH.slice(0, i >> 1).reduce((a, b) => a + b, 0);
      doc.roundedRect(at, row + 1.5, 8, 8, 2).fill(SHADES[i % SHADES.length]);
      write(partLabel(p, L), at + 15, row, partS);
      write(t('hours', { h: h(p.hours) }), at + cw - 50, row, { face: 'bold', size: 10, width: 50, align: 'right' });
    });
    y += below + 20;
  }

  /* ---- why: each reason once, however many lines share it ------------------- */

  const why = new Map<string, NoteSnap>();
  for (const l of items) for (const n of l.notes) why.set(n.titleEs, n);
  if (why.size) {
    const cw = (INNER - 28) / 2;
    const cards = [...why.values()].map((n) => {
      const [a, b] = [bi(n.titleEs, n.titleEn, L), bi(n.textEs, n.textEn, L)];
      const at: Style = { face: 'bold', size: 10.5, width: cw };
      const bt: Style = { size: 9.5, color: MUTE, width: cw };
      return { a, b, at, bt, h: tall(a, at) + 2 + tall(b, bt) + 14 };
    });
    title(t('why'), Math.max(...cards.slice(0, 2).map((c) => c.h)));
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2);
      const h = Math.max(...pair.map((c) => c.h));
      need(h);
      pair.forEach((c, k) => {
        const x = M + k * (cw + 28);
        const used = write(c.a, x, y, c.at);
        write(c.b, x, y + used + 2, c.bt);
      });
      y += h;
    }
  }

  /* ---- the end: the horizon and his signature, or a plain foot ------------- */

  const wa = whatsapp(contact.phone);
  const ig = contact.instagram.trim().replace(/^@/, '');
  const ways: [string, string][] = [];
  if (wa) ways.push([`WhatsApp ${contact.phone.trim()}`, wa]);
  if (/^[\w.]+$/.test(ig)) ways.push([`@${ig}`, `https://www.instagram.com/${ig}/`]);

  const { count } = doc.bufferedPageRange();
  const band = 104;
  const signed = y + 8 <= H - band;
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    if (i === count - 1 && signed) {
      const top = H - band;
      await black(top, band);
      doc.path(`M0 ${top + 36}Q${W / 2} ${top - 8} ${W} ${top + 36}Q${W / 2} ${top - 1} 0 ${top + 36}Z`).fill(RED);
      star(W / 2, top + 16, 32, RED);
      if (art.sign) doc.image(art.sign, W / 2 - 45, top + 44, { fit: [90, 44], align: 'center', valign: 'center' });
      ways.forEach(([text, href], k) => {
        const s: Style = { size: 10, color: BONE, width: 190, align: k ? 'right' : 'left' };
        const x = k ? W - M - 190 : M;
        write(text, x, top + 62, s);
        doc.link(x, top + 56, 190, 24, href);
      });
      continue;
    }
    rule(H - 40);
    write(`${t('eyebrow', { number: q.number })}${count > 1 ? ` · ${i + 1} / ${count}` : ''}`, M, H - 31, { size: 8.5, color: MUTE, width: 220 });
    write(ways.map(([text]) => text).join(' · '), W - M - 280, H - 31, { size: 8.5, color: MUTE, width: 280, align: 'right' });
  }
  doc.end();
  return done;
}
