/*
 * The focus point of a stored photo, found once and kept in a small file
 * beside it, so it is removed with the photo and needs no database column.
 */
import 'server-only';
import type { Focus, Img, SiteContent } from '@/lib/content-types';
import { findFocus } from '@/lib/focus';
import { isMediaSrc } from '@/lib/site-images';
import { getStore, mediaKey, previewKey } from '@/lib/storage';

const known = new Map<string, Promise<Focus | null>>();
const beside = (key: string) => `${key}.focus.json`;

export async function saveFocus(key: string, focus: Focus) {
  known.set(key, Promise.resolve(focus));
  await getStore().put(beside(key), Buffer.from(JSON.stringify(focus)), 'application/json');
}

/** The focus point already found for a photo, or null. */
export async function readFocus(key: string): Promise<Focus | null> {
  const hit = known.get(key);
  if (hit) return hit;
  const file = await getStore().get(beside(key));
  if (!file) return null;
  try {
    const focus = JSON.parse(file.body.toString('utf8')) as Focus;
    known.set(key, Promise.resolve(focus));
    return focus;
  } catch {
    return null;
  }
}

/** The focus point of a stored photo, found now if nobody asked before. */
export async function focusOf(key: string): Promise<Focus | null> {
  const saved = await readFocus(key);
  if (saved) return saved;
  // two visits at once share the work
  const late = known.get(key);
  if (late) return late;
  const work = (async () => {
    const photo = await getStore().get(key);
    if (!photo) return null;
    const focus = await findFocus(photo.body);
    await getStore().put(beside(key), Buffer.from(JSON.stringify(focus)), 'application/json');
    return focus;
  })().catch((e) => {
    console.error('[focus]', key, e);
    return null;
  });
  known.set(key, work);
  const found = await work;
  if (!found) known.delete(key);
  return found;
}

/** What to keep in sight of an album's cover: the part chosen in the Studio, else its subject. */
export const coverFocusOf = async (album: { id: string; coverFocus: Focus | null }, photo: { id: string; previewVersion: number }) =>
  album.coverFocus ?? focusOf(previewKey(album.id, photo.id, 'sm', photo.previewVersion));

async function fill(img: Img | null | undefined) {
  if (!img?.src || img.focus || !isMediaSrc(img.src)) return;
  const focus = await focusOf(mediaKey(img.src.split('/')[3], 'sm'));
  if (focus) img.focus = focus;
}

/** Gives a focus point to the site photos uploaded before the site looked for one. */
export async function withFocus(c: SiteContent): Promise<SiteContent> {
  await Promise.all([
    ...c.hero.slides.map((s) => fill(s.img)),
    ...c.work.pieces.flatMap((p) => [fill(p.img), ...(p.photos ?? []).map(fill)]),
    ...c.portfolio.wall.map((p) => fill(p.img)),
    ...Object.values(c.services).flat().map(fill),
    fill(c.about.portrait),
  ]);
  return c;
}
