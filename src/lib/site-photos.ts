import 'server-only';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import type { Img } from '@/lib/content-types';
import { hmac } from '@/lib/crypto';
import { getDb, schema } from '@/lib/db';
import { getDrive } from '@/lib/drive';
import { findFocus } from '@/lib/focus';
import { blurOf, makeSiteVariants, streamToBuffer } from '@/lib/images';
import { SITE_WIDTHS } from '@/lib/site-images';
import { getStore, mediaKey } from '@/lib/storage';

/*
 * The photos of the public site. Wherever one comes from (the library on
 * Drive, or a file for the portrait) the site keeps its own copies, encoded
 * once at every web size (AVIF + WebP) and without metadata. Visitors never
 * wait for Drive, and moving or deleting the original changes nothing here.
 */

const MAX_BYTES = 200 * 1024 ** 2;
const srcOf = (id: string) => `/api/media/${id}/lg`;

export async function storeSitePhoto(original: Buffer, id: string): Promise<Img> {
  const v = await makeSiteVariants(original, SITE_WIDTHS);
  const store = getStore();
  for (const f of v.files) {
    await store.put(mediaKey(id, f.width, 'avif'), f.avif, 'image/avif');
    await store.put(mediaKey(id, f.width, 'webp'), f.webp, 'image/webp');
  }
  // Fixed names for the Studio thumbnails and anything that still asks for lg / sm.
  await store.put(mediaKey(id, 'lg'), v.files[v.files.length - 1].webp, 'image/webp');
  await store.put(mediaKey(id, 'sm'), v.files[0].webp, 'image/webp');
  // last, so a row means that every copy is there
  const db = await getDb();
  await db.insert(schema.media).values({ id, width: v.width, height: v.height }).onConflictDoNothing();
  return { src: srcOf(id), w: v.width, h: v.height, blur: v.blur, focus: v.focus };
}

/** Copies already made, so the same photo in two places of the site is one photo. */
async function stored(id: string): Promise<Img | null> {
  const db = await getDb();
  const [row] = await db.select().from(schema.media).where(eq(schema.media.id, id));
  const small = row && (await getStore().get(mediaKey(id, 'sm')));
  if (!small) return null;
  const [blur, focus] = await Promise.all([blurOf(sharp(small.body)), findFocus(small.body)]);
  return { src: srcOf(id), w: row.width, h: row.height, blur, focus };
}

/**
 * A photo of the library, ready for the site. Its address is made from the
 * file and its version with a secret key: the same photo always gets the same
 * one, an edited original gets another, and nothing of Drive can be read in it.
 */
export async function sitePhotoFromDrive(fileId: string): Promise<Img> {
  const drive = await getDrive();
  const file = await drive.image(fileId);
  if (!file) throw new Error('That photo is not in your library any more.');
  if (file.size > MAX_BYTES) throw new Error('That file is over 200 MB. Export a JPEG of it.');
  const id = hmac('site-photo', `${file.id}:${file.md5 ?? file.size}`).slice(0, 16);
  return (await stored(id)) ?? storeSitePhoto(await streamToBuffer(await drive.openOriginal(file.id)), id);
}
