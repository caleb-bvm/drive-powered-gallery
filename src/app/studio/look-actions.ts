'use server';

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { requireAdmin } from '@/lib/admin';
import { bestColours, gather, SAMPLE, type PhotoColour, type PhotoColours } from '@/lib/photo-colours';
import { getStore, mediaKey } from '@/lib/storage';

/* Studio > Site > Look: the colours of the photos of the slideshow. */

/** A photo never changes under the same address, so its colours are worked out once. */
const g = globalThis as unknown as { __mgPhotoColours?: Map<string, PhotoColours> };
const known = (g.__mgPhotoColours ??= new Map());
const MOST_PHOTOS = 30;
const MOST_KNOWN = 300;

/** The small copy of a photo of the site. Only its own photos: any other address is nothing. */
async function small(src: string): Promise<Buffer | null> {
  const media = /^\/api\/media\/([\w-]{1,64})\/\w+$/.exec(src);
  if (media) return (await getStore().get(mediaKey(media[1], 'sm')))?.body ?? null;
  const sample = /^\/sample\/([\w-]+\.jpg)$/.exec(src);
  return sample ? fs.readFile(path.join(process.cwd(), 'public', 'sample', sample[1])) : null;
}

async function coloursOf(src: string): Promise<PhotoColours | null> {
  const before = known.get(src);
  if (before) return before;
  const photo = await small(src);
  if (!photo) return null;
  const rgb = await sharp(photo).resize(SAMPLE, SAMPLE, { fit: 'inside' }).flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha().raw().toBuffer();
  const colours = gather(rgb);
  if (known.size >= MOST_KNOWN) known.delete(known.keys().next().value!);
  known.set(src, colours);
  return colours;
}

export async function photoColours(srcs: string[]): Promise<{ ok: true; colours: PhotoColour[] } | { ok: false }> {
  try {
    await requireAdmin();
    const list = Array.isArray(srcs) ? [...new Set(srcs.filter((x) => typeof x === 'string'))].slice(0, MOST_PHOTOS) : [];
    const photos: { src: string; colours: PhotoColours }[] = [];
    // one after another: it is work for the processor, and visitors use it too
    for (const src of list) {
      const colours = await coloursOf(src).catch(() => null);
      if (colours) photos.push({ src, colours });
    }
    // none could be read: that is not the same as having no colour
    if (list.length && !photos.length) return { ok: false };
    return { ok: true, colours: bestColours(photos) };
  } catch (e) {
    console.error('[look]', e instanceof Error ? e.message : e);
    return { ok: false };
  }
}
