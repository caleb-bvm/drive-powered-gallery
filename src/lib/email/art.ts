import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import type { Focus } from '@/lib/content-types';
import { iconColors, iconSvg } from '@/lib/gallery-look';
import { contrast, type Palette } from '@/lib/palette';
import { galleryTone, HEAD_WIDTH, type Tone } from './frame';
import { drawable, fit, line, widthOf } from './lettering';

/*
 * The pictures of the emails. What carries the look of the site (its header,
 * the display face, the signature) is drawn here, because
 * most mail programs load no fonts and the dark modes repaint colours but never
 * pictures. The top is a whole rectangle with its own background, a card whose
 * corners the message rounds; what lies on the colour of the message is
 * transparent. All are twice the size they are shown at.
 */

/** The card, with the 12px of the message at each side of it. */
const W = 1152;
/** Around what the card holds, and around a photo in it. */
const PAD = 52;
const GAP = 24;

const publicFile = (...p: string[]) => path.join(process.cwd(), 'public', ...p);

/** The same few pictures are asked for while a note is typed: keep the last ones. */
const kept = new Map<string, Promise<Buffer>>();
function keep(key: string, make: () => Promise<Buffer>): Promise<Buffer> {
  const hit = kept.get(key);
  if (hit) return hit;
  const work = make();
  work.catch(() => kept.delete(key));
  kept.set(key, work);
  if (kept.size > 12) kept.delete(kept.keys().next().value!);
  return work;
}

const paint = (height: number, ground: string, layers: OverlayOptions[]) =>
  sharp({ create: { width: W, height: Math.round(height), channels: 3, background: ground } })
    .composite(layers)
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();

const svg = (h: number, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.round(h)}">${body}</svg>`);

const BAR = 128;
/** The bar: the name of the site, as on every page. */
const brand = (ink: string) => line('bold', 'Caleb’s Gallery', { x: PAD, y: BAR / 2 + 13, size: 38, fill: ink });

/** The part of a photo that keeps its subject, in the proportions asked for. */
async function crop(photo: Buffer, w: number, h: number, focus: Focus | null): Promise<Buffer> {
  const m = await sharp(photo).metadata();
  const k = Math.max(w / m.width, h / m.height);
  const [cw, ch] = [Math.min(m.width, Math.round(w / k)), Math.min(m.height, Math.round(h / k))];
  const f = focus ?? { x: 50, y: m.height > m.width ? 30 : 50 };
  const at = (room: number, pct: number) => Math.round(Math.max(0, Math.min(1, pct / 100)) * room);
  return sharp(photo)
    .extract({ left: at(m.width - cw, f.x), top: at(m.height - ch, f.y), width: cw, height: ch })
    .resize(w, h)
    .toBuffer();
}

/** His signature in black, for the PDF of a quote. */
export const signature = () => keep('sign', async () => sharp(await bareSign(400)).negate({ alpha: false }).png().toBuffer());

const bareSign = (width: number) => sharp(fs.readFileSync(publicFile('brand', 'bvm.png'))).ensureAlpha().trim().resize({ width }).png().toBuffer();

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/**
 * A drawing on a transparent ground with a thin edge in the colour it lies on:
 * unseen there, it keeps the drawing in sight where a mail program repaints
 * that colour for its dark mode.
 */
async function edged(drawing: Buffer, edge: string): Promise<Buffer> {
  const pad = 8;
  const { width, height } = await sharp(drawing).metadata();
  const flat = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${edge}"/></svg>`);
  const shape = await sharp(flat).composite([{ input: drawing, blend: 'dest-in' }]).png().toBuffer();
  const around = Array.from({ length: 16 }, (_, i) => [Math.round(Math.cos((i * Math.PI) / 8) * 5), Math.round(Math.sin((i * Math.PI) / 8) * 5)]);
  return sharp({ create: { width: width + pad * 2, height: height + pad * 2, channels: 4, background: CLEAR } })
    .composite([...around.map(([x, y]) => ({ input: shape, left: pad + x, top: pad + y })), { input: drawing, left: pad, top: pad }])
    .png()
    .toBuffer();
}

/** His signature alone, for the end of an email: white on a dark colour, black on a light one. */
export const signatureOn = (t: Pick<Tone, 'body' | 'ink'>) =>
  keep(`sign ${t.body} ${t.ink}`, async () => {
    const white = await bareSign(320);
    return edged(contrast(t.ink, '#ffffff') > contrast(t.ink, '#000000') ? await sharp(white).negate({ alpha: false }).png().toBuffer() : white, t.body);
  });

/** Between the letters of a title, in thousandths of its size. */
const TIGHT = -18;

/** The words that open the message, in the display face of the site. As wide as the text under them (HEAD_WIDTH). */
export const headline = (text: string, t: Pick<Tone, 'body' | 'ink'>) =>
  keep(JSON.stringify(['headline', text, t.body, t.ink]), async () => {
    // the edge at the left goes almost whole, so the words start where the text under them does
    const cut = 5;
    const w = HEAD_WIDTH * 2 - 16 + cut;
    // a greeting whose name can't be drawn goes without it
    const f = fit(drawable(text).replace(/ +!/g, '!'), { width: w - 8, max: 2, largest: 92, smallest: 64, track: TIGHT });
    const step = f.size * 1.08;
    const base = f.size * 0.92;
    const h = Math.ceil(base + step * (f.lines.length - 1) + f.size * 0.28);
    const body = f.lines.map((l, i) => line('display', l, { x: 0, y: base + step * i, size: f.size, fill: t.ink, track: TIGHT })).join('');
    const drawn = await edged(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).png().toBuffer(), t.body);
    return sharp(drawn).extract({ left: cut, top: 0, width: HEAD_WIDTH * 2, height: h + 16 }).png().toBuffer();
  });

export interface DeliveryArt {
  name: string;
  palette: Palette | null;
  icon: string | null;
  photo: { key: string; focus: Focus | null; read: () => Promise<Buffer | null> } | null;
}

/** The lines of a title and the room they take, from the top of the first one to the foot of the last. */
function titled(text: string, o: { y: number; max: number; largest: number; smallest: number; fill: string }) {
  const t = fit(text, { width: W - PAD * 2, track: TIGHT, ...o });
  const step = t.size * 1.02;
  const base = o.y + t.size * 0.74;
  const end = base + step * (t.lines.length - 1);
  return { end, body: t.lines.map((l, i) => line('display', l, { x: PAD, y: base + step * i, size: t.size, fill: o.fill, track: TIGHT })).join('') };
}

/** The gallery as it opens: its cover with round corners and its name, large. */
export function deliveryTop(a: DeliveryArt): Promise<Buffer> {
  return keep(JSON.stringify(['delivery', a.name, a.palette, a.icon, a.photo?.key, a.photo?.focus]), async () => {
    const { art, artInk } = galleryTone(a.palette);
    const layers: OverlayOptions[] = [];
    let y = BAR;
    const photo = await a.photo?.read();
    if (photo) {
      const m = await sharp(photo).metadata();
      const w = W - GAP * 2;
      // an upright one is framed in the Studio in this same shape (CoverFrame.tsx)
      const h = Math.round(w / (m.height > m.width ? 1200 / 1122 : 1.5));
      const corners = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="40"/></svg>`);
      layers.push({ input: await sharp(await crop(photo, w, h, a.photo!.focus)).composite([{ input: corners, blend: 'dest-in' }]).png().toBuffer(), left: GAP, top: y });
      y += h;
    }
    const t = titled(drawable(a.name) || 'Caleb’s Gallery', { y: y + 56, max: 3, largest: 148, smallest: 56, fill: artInk });
    const h = t.end + 72;
    layers.push({ input: svg(h, brand(artInk) + t.body), left: 0, top: 0 });
    if (a.icon) {
      const { bg, ink } = iconColors(a.palette);
      layers.push({ input: await sharp(Buffer.from(iconSvg(a.icon, bg, ink, 30)), { density: 72 }).resize(80, 80).png().toBuffer(), left: W - PAD - 80, top: (BAR - 80) / 2 });
    }
    return paint(h, art, layers);
  });
}

/** The head of a quote: what it is for, large, and its number in a label. */
export function quoteTop(q: { title: string; label: string }, tone: Pick<Tone, 'art' | 'artInk'>): Promise<Buffer> {
  return keep(JSON.stringify(['quote', q, tone.art, tone.artInk]), async () => {
    const { art, artInk } = tone;
    const title = drawable(q.title);
    const label = drawable(q.label);
    const t = titled(title || label, { y: BAR + 72, max: 3, largest: 168, smallest: 60, fill: artInk });
    let body = brand(artInk) + t.body;
    let h = t.end + 72;
    if (title) {
      const size = 30;
      const [w, high, top] = [widthOf('bold', label, size) + 56, 68, t.end + 56];
      body += `<rect x="${PAD}" y="${top}" width="${w}" height="${high}" rx="${high / 2}" fill="${artInk}"/>${line('bold', label, { x: PAD + 28, y: top + high / 2 + 11, size, fill: art })}`;
      h = top + high + 56;
    }
    return paint(h, art, [{ input: svg(h, body), left: 0, top: 0 }]);
  });
}
