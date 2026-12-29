import sharp from 'sharp';
import { cleanIcon, iconMask, iconSvg } from '@/lib/gallery-look';
import { relief } from '@/lib/icon-relief';
import { cleanHex, inkOn } from '@/lib/palette';

const SIZES = new Set([180, 192, 512]);

/** A gallery's icon: SVG for browser tabs, PNG for the shortcut on a phone. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const icon = cleanIcon(q.get('i'));
  const bg = cleanHex(q.get('c'));
  const s = q.get('s') ?? 'svg';
  if (!icon || !bg || (s !== 'svg' && !SIZES.has(Number(s)))) return new Response('Not found', { status: 404 });
  const headers = { 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' };
  const ink = inkOn(bg);
  if (s === 'svg') return new Response(iconSvg(icon, bg, ink), { headers: { ...headers, 'content-type': 'image/svg+xml' } });
  const size = Number(s);
  const second = cleanHex(q.get('k'));
  if (second) {
    // worked out larger than it is served, so its edges are clean
    const n = size > 192 ? size : size * 2;
    const { data, info } = await sharp(Buffer.from(iconMask(icon)), { density: (72 * n) / 100 }).resize(n, n).greyscale().raw().toBuffer({ resolveWithObject: true });
    const mask = Float32Array.from({ length: n * n }, (_, i) => data[i * info.channels] / 255);
    const art = await sharp(Buffer.from(relief(mask, n, bg, second).buffer), { raw: { width: n, height: n, channels: 4 } }).resize(size, size).removeAlpha().png().toBuffer();
    return new Response(new Uint8Array(art), { headers: { ...headers, 'content-type': 'image/png' } });
  }
  // phones round the corners themselves
  const png = await sharp(Buffer.from(iconSvg(icon, bg, ink, 0)), { density: (72 * size) / 100 }).resize(size, size).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { ...headers, 'content-type': 'image/png' } });
}
