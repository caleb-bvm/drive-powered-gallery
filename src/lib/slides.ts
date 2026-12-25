/* What a gallery's show passes, in order: the opening, each chapter's name, the photos and the end. */
import type { GPhoto } from './gallery-types';

export interface Slide {
  /** Stays the same photo when the screen turns and the photos pair up differently */
  id: string;
  kind: 'title' | 'chapter' | 'photos' | 'end';
  name: string;
  photos: GPhoto[];
  /** Of a pair: the widths (side by side) or the heights (one over the other) added up, for a side of 1 */
  sum: number;
}

const card = (id: string, kind: Slide['kind'], name = ''): Slide => ({ id, kind, name, photos: [], sum: 0 });

/** Whether every photo of a chapter comes together; sorted by name or date they may be mixed. */
function together(photos: GPhoto[]) {
  const seen = new Set<string | null>();
  let last: string | null | undefined;
  for (const p of photos) {
    if (p.chapterId === last) continue;
    if (seen.has(p.chapterId)) return false;
    seen.add((last = p.chapterId));
  }
  return true;
}

/**
 * On a wide screen two upright photos in a row share it, so it is not left half empty;
 * on an upright one, two wide photos do.
 */
export function buildSlides(photos: GPhoto[], chapters: { id: string; name: string }[], wide: boolean): Slide[] {
  const out = [card('title', 'title')];
  const announce = chapters.length > 1 && together(photos);
  const pairs = (p?: GPhoto) => !!p && (wide ? p.w / p.h < 0.95 : p.w / p.h > 1.05);
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    if (announce && (i === 0 || photos[i - 1].chapterId !== p.chapterId)) {
      const c = chapters.find((x) => x.id === p.chapterId);
      if (c) out.push(card(`chapter:${c.id}`, 'chapter', c.name));
    }
    const next = photos[i + 1];
    const set = pairs(p) && pairs(next) && next.chapterId === p.chapterId ? [p, next] : [p];
    out.push({ id: p.id, kind: 'photos', name: '', photos: set, sum: set.reduce((s, x) => s + (wide ? x.w / x.h : x.h / x.w), 0) });
    i += set.length - 1;
  }
  out.push(card('end', 'end'));
  return out;
}

/** The slide with this id, or the one its photo is in now. */
export const findSlide = (slides: Slide[], id: string) =>
  Math.max(0, slides.findIndex((s) => s.id === id || s.photos.some((p) => p.id === id)));
