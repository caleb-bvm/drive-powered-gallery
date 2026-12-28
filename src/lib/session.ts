import 'server-only';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { sign, verify, hmac } from '@/lib/crypto';
import { env } from '@/lib/env';

/*
 * After a code or a link works, the browser gets a signed HttpOnly cookie
 * instead of keeping the code. Every gallery request re-checks the album:
 * closed, expired or a changed code (version bump) ends the session. Who came
 * in with the link depends on the link instead: on, and still the same one.
 *
 * Each gallery has its own cookie, so one person can keep several open and each
 * shortcut opens its own. LAST repeats the one opened most recently: the rail
 * links to it, and the old address /galeria goes there.
 */

const LAST = 'mg_gallery';
const EACH = 'mg_g_';
/** Browsers and the server limit how much cookies can weigh. */
const MAX_OPEN = 12;
const MAX_SESSION_MS = 30 * 24 * 3600 * 1000;

export type Role = 'client' | 'guest';
interface Payload {
  a: string;
  /** Version of the code, or of the link when it came in with it. */
  v: number;
  l?: 1;
  r: Role;
  exp: number;
}

export async function startSession(album: Album, role: Role, byLink = false) {
  const albumId = album.id;
  const exp = Math.min(Date.now() + MAX_SESSION_MS, album.expiresAt.getTime());
  const token = sign('gallery-session', { a: albumId, v: byLink ? album.linkVersion : album.codeVersion, ...(byLink && { l: 1 }), r: role, exp } satisfies Payload);
  const jar = await cookies();
  const others = (await openSessions()).filter((s) => s.p.a !== albumId);
  // the ones that end first make room
  for (const s of others.slice(MAX_OPEN - 1)) jar.delete(EACH + s.p.a);
  jar.set(EACH + albumId, token, cookieFor(exp));
  jar.set(LAST, token, cookieFor(exp));
}

const cookieFor = (exp: number) => ({ httpOnly: true, secure: env.isProd, sameSite: 'lax' as const, path: '/', expires: new Date(exp) });

/** The galleries this browser has open, the one that ends last first. */
async function openSessions() {
  return (await cookies())
    .getAll()
    .filter((c) => c.name.startsWith(EACH))
    .flatMap((c) => {
      const p = verify<Payload>('gallery-session', c.value);
      return p && c.name === EACH + p.a ? [{ p, token: c.value }] : [];
    })
    .sort((a, b) => b.p.exp - a.p.exp);
}

/** Leave one gallery. Any other one stays open. */
export async function endSession(albumId: string) {
  const jar = await cookies();
  jar.delete(EACH + albumId);
  if (verify<Payload>('gallery-session', jar.get(LAST)?.value)?.a !== albumId) return;
  const next = (await openSessions()).find((s) => s.p.a !== albumId);
  if (next) jar.set(LAST, next.token, cookieFor(next.p.exp));
  else jar.delete(LAST);
}

export type Album = typeof schema.albums.$inferSelect;

export function albumIsOpen(album: Album, now = new Date()) {
  return album.status === 'live' && album.expiresAt > now;
}

/** True when this browser still carries a gallery cookie, valid or not (to explain a lapsed session). */
export async function hadGallerySession(albumId?: string) {
  return (await cookies()).has(albumId ? EACH + albumId : LAST);
}

export type OpenGallery = { album: Album; role: Role };

/** The album this browser opened last, or null. */
export async function currentGallery(): Promise<OpenGallery | null> {
  return openAlbum(verify<Payload>('gallery-session', (await cookies()).get(LAST)?.value));
}

/** One album, if this browser has opened it with its code or its link. */
export async function galleryFor(albumId: string | null): Promise<OpenGallery | null> {
  if (!albumId) return null;
  const jar = await cookies();
  // LAST also holds the galleries opened before each one had its own cookie
  for (const name of [EACH + albumId, LAST]) {
    const p = verify<Payload>('gallery-session', jar.get(name)?.value);
    const g = p?.a === albumId ? await openAlbum(p) : null;
    if (g) return g;
  }
  return null;
}

async function openAlbum(p: Payload | null): Promise<OpenGallery | null> {
  if (!p) return null;
  const db = await getDb();
  const [album] = await db.select().from(schema.albums).where(eq(schema.albums.id, p.a)).limit(1);
  if (!album || !albumIsOpen(album)) return null;
  if (p.l ? !album.linkOn || album.linkVersion !== p.v : album.codeVersion !== p.v) return null;
  return { album, role: p.r };
}

/* ---- signed preview URLs ------------------------------------------------ */

const BUCKET = 6 * 3600 * 1000;

/** Preview links expire after 6 to 12 hours; bucketing keeps them cacheable. */
export function previewUrl(photoId: string, size: 'sm' | 'lg', version: number, now = Date.now()) {
  const e = Math.ceil(now / BUCKET) * BUCKET + BUCKET;
  const s = hmac('preview', `${photoId}:${size}:${version}:${e}`).slice(0, 22);
  return `/api/p/${photoId}/${size}?v=${version}&e=${e}&s=${s}`;
}

export function checkPreviewSig(photoId: string, size: string, version: string, e: string, s: string) {
  const exp = Number(e);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  return hmac('preview', `${photoId}:${size}:${version}:${exp}`).slice(0, 22) === s;
}
