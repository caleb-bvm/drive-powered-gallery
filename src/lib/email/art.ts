import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import type { Focus } from '@/lib/content-types';
import { iconColors, iconSvg, type HeaderId } from '@/lib/gallery-look';
import { contrast, ORIGINAL, themeVars, type Palette } from '@/lib/palette';
import { HEAD_WIDTH, type Tone } from './frame';
import { drawable, fit, line } from './lettering';

/*
 * The pictures of the emails. What carries the look of the site (its header,
 * the display face, the signature) is drawn here, because
 * most mail programs load no fonts and the dark modes repaint colours but never
 * pictures. The top is a whole rectangle with its own background; what lies on
 * the colour of the message is transparent. All are twice the size they are
 * shown at.
 */

const W = 1200;
const RING = 'M0 75a200 74 0 1 0 400 0a200 74 0 1 0-400 0ZM1 74a199.2 71.6 0 1 1 398.4 0a199.2 71.6 0 1 1-398.4 0Z';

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

interface Tones {
  ground: string;
  ink: string;
  mark: string;
  light: boolean;
}

function tones(palette: Palette | null): Tones {
  if (!palette) return { ground: ORIGINAL.ground, ink: '#f1f0ec', mark: ORIGINAL.accent, light: false };
  const v = themeVars(palette);
  return { ground: palette.ground, ink: v['--g-ink'], mark: v['--g-mark'], light: v['--g-scheme'] === 'light' };
}

async function paint(height: number, c: Tones, layers: OverlayOptions[]): Promise<Buffer> {
  const h = Math.round(height);
  const film = c.light ? 'film-light.avif' : 'film.png';
  return sharp({ create: { width: W, height: h, channels: 3, background: c.ground } })
    .composite([{ input: await sharp(publicFile('textures', film)).resize(256, 256).extract({ left: 0, top: 0, width: 256, height: Math.min(256, h) }).png().toBuffer(), tile: true }, ...layers])
    .jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();
}

const svg = (h: number, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.round(h)}">${body}</svg>`);

const CASE = 124;
/** The header: the name of the site, as on every page. */
const brand = (c: Tones) => line('display', 'Caleb’s Gallery', { x: 48, y: CASE / 2 + 18, size: 56, fill: c.ink });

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

/** The two pictures of the PDF of a quote: grain on black for a band this high, in points of a Letter page, and his signature in black, both without anything else. */
export const filmBand = (high: number) => keep(`film ${high}`, () => paint((high * W) / 612, tones(null), []));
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

/** The words that open the message, in the display face of the site. As wide as the text under them (HEAD_WIDTH). */
export const headline = (text: string, t: Pick<Tone, 'body' | 'ink'>) =>
  keep(JSON.stringify(['headline', text, t.body, t.ink]), async () => {
    // the edge at the left goes almost whole, so the words start where the text under them does
    const cut = 5;
    const w = HEAD_WIDTH * 2 - 16 + cut;
    // a greeting whose name can't be drawn goes without it
    const f = fit(drawable(text).replace(/ +!/g, '!'), { width: w - 8, max: 2, largest: 124, smallest: 80, track: -10 });
    const step = f.size * 0.96;
    const base = f.size * 0.86;
    const h = Math.ceil(base + step * (f.lines.length - 1) + f.size * 0.28);
    const body = f.lines.map((l, i) => line('display', l, { x: 0, y: base + step * i, size: f.size, fill: t.ink, track: -10 })).join('');
    const drawn = await edged(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).png().toBuffer(), t.body);
    return sharp(drawn).extract({ left: cut, top: 0, width: HEAD_WIDTH * 2, height: h + 16 }).png().toBuffer();
  });

export interface DeliveryArt {
  name: string;
  palette: Palette | null;
  header: HeaderId;
  icon: string | null;
  photo: { key: string; focus: Focus | null; read: () => Promise<Buffer | null> } | null;
}

/** The gallery as it opens: the cover from edge to edge and the name inside its ring. */
export function deliveryTop(a: DeliveryArt): Promise<Buffer> {
  return keep(JSON.stringify(['delivery', a.name, a.palette, a.header, a.icon, a.photo?.key, a.photo?.focus]), async () => {
    const c = tones(a.palette);
    const layers: OverlayOptions[] = [];
    let y = CASE;
    const photo = await a.photo?.read();
    if (photo) {
      const m = await sharp(photo).metadata();
      // an upright one is framed in the Studio in this same shape (CoverFrame.tsx)
      const h = m.height > m.width ? 1122 : 800;
      layers.push({ input: await crop(photo, W, h, a.photo!.focus), left: 0, top: y });
      y += h;
    }
    const ring = a.header === 'orbit';
    const name = drawable(a.name);
    const t = fit(name || 'Caleb’s Gallery', { width: ring ? 800 : 1040, max: 2, largest: 190, smallest: 84, track: -10 });
    const step = t.size * 0.94;
    const block = t.size * 0.72 + step * (t.lines.length - 1);
    const room = ring ? 128 : 84;
    const mid = y + room + block / 2;
    const h = y + room * 2 + block;
    let body = brand(c);
    if (ring) {
      const [rw, rh] = [1060, block + 150];
      body += `<path transform="translate(${W / 2 - rw / 2} ${mid - rh / 2}) scale(${rw / 400} ${rh / 150})" fill-rule="evenodd" fill="${c.mark}" d="${RING}"/>`;
    }
    t.lines.forEach((l, i) => {
      body += line('display', l, { x: W / 2, y: mid - block / 2 + t.size * 0.72 + step * i, size: t.size, fill: c.ink, track: -10, anchor: 'middle' });
    });
    layers.push({ input: svg(h, body), left: 0, top: 0 });
    if (a.icon) {
      const { bg, ink } = iconColors(a.palette);
      layers.push({ input: await sharp(Buffer.from(iconSvg(a.icon, bg, ink)), { density: 72 }).resize(76, 76).png().toBuffer(), left: W - 48 - 76, top: Math.round((CASE - 76) / 2) });
    }
    return paint(h, c, layers);
  });
}

/** The head of a quote: what it is for, large. */
export function quoteTop(q: { title: string; label: string }): Promise<Buffer> {
  return keep(JSON.stringify(['quote', q]), async () => {
    const c = tones(null);
    const title = drawable(q.title);
    const t = fit(title || drawable(q.label), { width: 1104, max: 3, largest: 230, smallest: 96, track: -14 });
    const step = t.size * 0.9;
    const top = CASE + 96;
    const base = top + t.size * 0.72;
    const last = base + step * (t.lines.length - 1);
    const h = last + (title ? 158 : 96);
    let body = brand(c);
    t.lines.forEach((l, i) => {
      body += line('display', l, { x: 48, y: base + step * i, size: t.size, fill: c.ink, track: -14 });
    });
    if (title) body += line('wide', drawable(q.label), { x: 50, y: last + 92, size: 32, fill: c.ink });
    return paint(h, c, [{ input: svg(h, body), left: 0, top: 0 }]);
  });
}
