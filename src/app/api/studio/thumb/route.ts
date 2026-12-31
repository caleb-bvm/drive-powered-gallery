import { getAdmin } from '@/lib/admin';
import { getDrive } from '@/lib/drive';

/** Drive thumbnails for the Studio's cover picker (admin only), and a large one, with &large, to frame it. */
export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response('Unauthorized', { status: 401 });
  const ask = new URL(req.url).searchParams;
  const id = ask.get('id');
  if (!id) return new Response('Bad request', { status: 400 });
  const buf = await (await getDrive()).thumbnail(id, ask.has('large') ? 1600 : undefined).catch(() => null);
  if (!buf) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600' } });
}
