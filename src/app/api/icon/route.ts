import sharp from 'sharp';
import { cleanIcon, iconSvg } from '@/lib/gallery-look';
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
  // phones round the corners themselves
  const png = await sharp(Buffer.from(iconSvg(icon, bg, ink, 0)), { density: (72 * size) / 100 }).resize(size, size).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { ...headers, 'content-type': 'image/png' } });
}
