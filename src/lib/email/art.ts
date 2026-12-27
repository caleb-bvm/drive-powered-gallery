import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import type { Focus } from '@/lib/content-types';
import { iconColors, iconSvg, type HeaderId } from '@/lib/gallery-look';
import { ORIGINAL, themeVars, type Palette } from '@/lib/palette';
import { drawable, fit, line } from './lettering';

/*
 * The pictures of the emails. What carries the look of the site (the case of
 * the television, the display face, the horizon, the signature) is drawn here,
 * because no mail program loads fonts and the dark modes repaint colours but
 * never pictures. Each one is a whole rectangle with its own background, twice
 * the size it is shown at.
 */

const W = 1200;
const STAR = 'M50 0 52.49 43.99 69.09 30.91 56.01 47.51 100 50 56.01 52.49 69.09 69.09 52.49 56.01 50 100 47.51 56.01 30.91 69.09 43.99 52.49 0 50 43.99 47.51 30.91 30.91 47.51 43.99Z';
const RING = 'M0 75a200 74 0 1 0 400 0a200 74 0 1 0-400 0ZM1 74a199.2 71.6 0 1 1 398.4 0a199.2 71.6 0 1 1-398.4 0Z';

const star = (cx: number, cy: number, size: number, fill: string) => `<path transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 100})" d="${STAR}" fill="${fill}"/>`;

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
  star: string;
  light: boolean;
}

function tones(palette: Palette | null): Tones {
  if (!palette) return { ground: ORIGINAL.ground, ink: '#f1f0ec', mark: ORIGINAL.accent, star: ORIGINAL.accent, light: false };
  const v = themeVars(palette);
  return { ground: palette.ground, ink: v['--g-ink'], mark: v['--g-mark'], star: v['--g-star'], light: v['--g-scheme'] === 'light' };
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
/** The case of the television: the name of the site, as on every page. */
const brand = (c: Tones) => star(66, CASE / 2, 38, c.mark) + line('display', 'Caleb’s Gallery', { x: 102, y: CASE / 2 + 18, size: 56, fill: c.ink });

/** The curved glass every page is seen through, around a box. */
function glass(x: number, y: number, w: number, h: number): string {
  const p = (px: number, py: number) => `${(x + (w * px) / 100).toFixed(1)} ${(y + (h * py) / 100).toFixed(1)}`;
  return `M${p(0.4, 5)}Q${p(0.3, 1.8)} ${p(2.6, 1.6)}Q${p(50, -1)} ${p(97.4, 1.6)}Q${p(99.7, 1.8)} ${p(99.6, 5)}Q${p(100.6, 50)} ${p(99.6, 95)}Q${p(99.7, 98.2)} ${p(97.4, 98.4)}Q${p(50, 101)} ${p(2.6, 98.4)}Q${p(0.3, 98.2)} ${p(0.4, 95)}Q${p(-0.6, 50)} ${p(0.4, 5)}Z`;
}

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

/**
 * His signature alone on a transparent ground, white, for the end of a quote's
 * email. A thin black edge, unseen on black, keeps it in sight where a mail
 * program turns the black of the message into white.
 */
export const signatureLight = () =>
  keep('sign light', async () => {
    const pad = 8;
    const white = await sharp(await bareSign(320)).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const { width, height } = await sharp(white).metadata();
    const ink = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${ORIGINAL.ground}"/></svg>`);
    const shape = await sharp(ink).composite([{ input: white, blend: 'dest-in' }]).png().toBuffer();
    const around = Array.from({ length: 16 }, (_, i) => [Math.round(Math.cos((i * Math.PI) / 8) * 5), Math.round(Math.sin((i * Math.PI) / 8) * 5)]);
    const wide = await sharp(shape).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    return sharp({ create: { width: width + pad * 2, height: height + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([...around.map(([x, y]) => ({ input: shape, left: pad + x, top: pad + y })), { input: wide }, { input: white, left: pad, top: pad }])
      .png()
      .toBuffer();
  });

export interface DeliveryArt {
  name: string;
  palette: Palette | null;
  header: HeaderId;
  icon: string | null;
  photo: { key: string; focus: Focus | null; read: () => Promise<Buffer | null> } | null;
}

/** The gallery as it opens: the cover behind the glass and the name inside its ring. */
export function deliveryTop(a: DeliveryArt): Promise<Buffer> {
  return keep(JSON.stringify(['delivery', a.name, a.palette, a.header, a.icon, a.photo?.key, a.photo?.focus]), async () => {
    const c = tones(a.palette);
    const layers: OverlayOptions[] = [];
    let y = CASE;
    const photo = await a.photo?.read();
    if (photo) {
      const m = await sharp(photo).metadata();
      const [x, w] = [20, W - 40];
      const h = m.height > m.width ? 1160 : 774;
      const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${glass(0, 0, w, h)}" fill="#fff"/></svg>`);
      const framed = await sharp(await crop(photo, w, h, a.photo!.focus)).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
      layers.push({ input: framed, left: x, top: y });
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
      body += star(W / 2 + rw * 0.42, mid - rh * 0.271, 84, c.star);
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

/** The end of every page: the light coming over the horizon, and his signature. */
export function closing(palette: Palette | null): Promise<Buffer> {
  return keep(JSON.stringify(['closing', palette]), async () => {
    const c = tones(palette);
    const h = 400;
    const arc = `<path d="M0 150Q600 34 1200 150Q660 52 0 150Z" fill="${c.mark}"/>${star(W / 2, 94, 116, c.star)}`;
    const raw = sharp(fs.readFileSync(publicFile('brand', 'bvm.png'))).ensureAlpha().trim().resize({ width: 340, height: 170, fit: 'inside' });
    const sign = await raw.png().toBuffer({ resolveWithObject: true });
    // his signature is white: on a light background it is printed in black
    const ink = c.light ? await sharp(sign.data).negate({ alpha: false }).png().toBuffer() : sign.data;
    return paint(h, c, [
      { input: svg(h, arc), left: 0, top: 0 },
      { input: ink, left: Math.round((W - sign.info.width) / 2), top: 184 },
    ]);
  });
}
