'use server';

import { focusOf } from '@/lib/focus-store';
import { focusPosition } from '@/lib/site-images';
import { previewKey } from '@/lib/storage';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { isValidCodeFormat, normalizeCode } from '@/lib/codes';
import { albumByLink, codeHash, logEvent } from '@/lib/albums';
import { isBlocked, recordAttempt } from '@/lib/ratelimit';
import { clientIp, describeVisitor } from '@/lib/request';
import { galleryFor, previewUrl, startSession, type Album, type Role } from '@/lib/session';
import { randomId } from '@/lib/crypto';
import { env } from '@/lib/env';
import { themeCss } from '@/lib/palette';

export type UnlockResult =
  | { status: 'ok'; reveal: { id: string; name: string; place: string; date: string | null; count: number; cover: string | null; focus: string; theme: string } }
  | { status: 'wrong' | 'linkoff' | 'blocked' | 'preparing' | 'error' }
  | { status: 'expired'; closedOn: string };

async function deviceId() {
  const jar = await cookies();
  let id = jar.get('mg_d')?.value;
  if (!id || id.length > 40) {
    id = randomId(12);
    jar.set('mg_d', id, { httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/', maxAge: 400 * 24 * 3600 });
  }
  return id;
}

export async function unlock(raw: string): Promise<UnlockResult> {
  try {
    const ip = await clientIp();
    const device = await deviceId();
    if (await isBlocked(ip, device)) return { status: 'blocked' };

    const code = normalizeCode(raw);
    const db = await getDb();
    const [row] = isValidCodeFormat(code)
      ? await db
          .select({ album: schema.albums, role: schema.accessCodes.role })
          .from(schema.accessCodes)
          .innerJoin(schema.albums, eq(schema.albums.id, schema.accessCodes.albumId))
          .where(eq(schema.accessCodes.hash, codeHash(code)))
          .limit(1)
      : [];

    if (!row) {
      await recordAttempt(ip, device, false);
      return { status: 'wrong' };
    }
    await recordAttempt(ip, device, true);
    return await enter(row.album, row.role === 'guest' ? 'guest' : 'client');
  } catch (e) {
    console.error('[unlock]', e);
    return { status: 'error' };
  }
}

/**
 * The link needs no code. It can't be guessed, so wrong ones are not counted:
 * opening an old link a few times must not lock the client out of typing the code.
 */
export async function openLink(token: string): Promise<UnlockResult> {
  try {
    const album = await albumByLink(token);
    return album ? await enter(album, 'client', true) : { status: 'linkoff' };
  } catch (e) {
    console.error('[link]', e);
    return { status: 'error' };
  }
}

async function enter(album: Album, role: Role, byLink = false): Promise<UnlockResult> {
  const now = new Date();
  if (album.status === 'closed' || album.expiresAt <= now) {
    const closed = album.status === 'closed' && album.expiresAt > now ? album.updatedAt : album.expiresAt;
    return { status: 'expired', closedOn: closed.toISOString() };
  }
  if (album.status !== 'live') return { status: 'preparing' };

  // a link is opened again and again from the same chat: that is one unlock, not many
  const again = byLink && (await galleryFor(album.id))?.role === 'client';
  await startSession(album, role, byLink);
  if (!again) await logEvent(album.id, 'unlock', [byLink ? 'Link' : role === 'guest' ? 'Guest code' : '', await describeVisitor()].filter(Boolean).join(', '));

  let cover: string | null = null;
  let focus = '50% 50%';
  if (album.coverPhotoId) {
    const db = await getDb();
    const [p] = await db.select().from(schema.photos).where(eq(schema.photos.id, album.coverPhotoId));
    if (p?.previewVersion) {
      cover = previewUrl(p.id, 'lg', p.previewVersion);
      const at = await focusOf(previewKey(album.id, p.id, 'sm', p.previewVersion));
      focus = focusPosition({ w: p.width ?? 3, h: p.height ?? 2, focus: at ?? undefined });
    }
  }
  return {
    status: 'ok',
    reveal: { id: album.id, name: album.name, place: album.place, date: album.eventDate, count: album.photoCount, cover, focus, theme: themeCss(album.palette) },
  };
}
