/*
 * The portfolio wall (/portafolio): every photo on the site, each once, in
 * this order: the selected work and its series, the photos added only to the
 * portfolio, the photos of each services page, then the cover slides.
 * The Studio hides photos and picks the opening one by the photo's address.
 */
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES, type CoverageId } from '@/lib/coverage';
import { hasSeries, type Bi, type Img, type SiteContent } from '@/lib/content-types';

export type WallSource = 'work' | 'series' | 'own' | 'page' | 'hero';

export interface WallItem {
  img: Img;
  title: Bi;
  meta?: Bi;
  source: WallSource;
}

/** The name of a coverage in both languages. */
export const groupTitle = (id: CoverageId): Bi => {
  const g = SERVICE_GROUPS.find((x) => x.id === id);
  return { es: g?.es ?? id, en: g?.en ?? id };
};

/** Every photo that can be on the wall, hidden ones included, in wall order. */
export function wallItems(c: SiteContent): WallItem[] {
  const seen = new Set<string>();
  const out: WallItem[] = [];
  const add = (w: WallItem) => {
    if (!w.img?.src || seen.has(w.img.src)) return;
    seen.add(w.img.src);
    out.push(w);
  };
  for (const p of c.work.pieces) {
    add({ img: p.img, title: p.title, meta: p.meta, source: 'work' });
    if (hasSeries(p)) for (const img of p.photos) add({ img, title: p.title, meta: p.meta, source: 'series' });
  }
  for (const o of c.portfolio.photos) add({ img: o.img, title: o.caption, source: 'own' });
  for (const { id } of COVERAGES) for (const img of c.services[id]) add({ img, title: groupTitle(id), source: 'page' });
  for (const s of c.hero.slides) add({ img: s.img, title: s.caption, source: 'hero' });
  return out;
}

/** The photos shown, opening photo first: the one picked in the Studio, else the first landscape. */
export function visibleWall(c: SiteContent): WallItem[] {
  const hidden = new Set(c.portfolio.hidden);
  const shown = wallItems(c).filter((w) => !hidden.has(w.img.src));
  let at = c.portfolio.lead ? shown.findIndex((w) => w.img.src === c.portfolio.lead) : -1;
  if (at < 0) at = Math.max(0, shown.findIndex((w) => w.img.w >= w.img.h));
  return shown.length ? [shown[at], ...shown.filter((_, i) => i !== at)] : [];
}
