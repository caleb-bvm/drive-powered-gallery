import { pingAnswer } from '@/lib/settings-check';

/** Lets the Studio find out whether an address leads to this same site (src/lib/settings-check.ts). */
export async function GET(req: Request) {
  const n = new URL(req.url).searchParams.get('n') ?? '';
  if (!/^[\w-]{16,64}$/.test(n)) return new Response('Bad request', { status: 400 });
  return new Response(pingAnswer(n), { headers: { 'cache-control': 'no-store' } });
}
