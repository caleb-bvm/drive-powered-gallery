/*
 * The portfolio wall (/portfolio): the photos chosen for it in the Studio, in
 * the order given there. The first one shown opens the page. A photo comes from
 * another part of the site or from Drive for the portfolio alone. One that
 * comes from the site is `linked`: it takes its words and framing from there
 * and, if it is taken out of there, stays on the wall with the last ones it had.
 */
import { SERVICE_GROUPS } from './catalog-seed.ts';
import { COVERAGES, type CoverageId } from './coverage.ts';
import { piecePhotos, type Bi, type Img, type PortfolioContent, type SiteContent, type WallPhoto } from './content-types.ts';

export type WallSource = 'work' | 'series' | 'page' | 'hero';

/** A photo of another part of the site. */
export interface SitePhoto {
  img: Img;
  title: Bi;
  meta?: Bi;
  source: WallSource;
}

export interface WallItem extends Omit<SitePhoto, 'source'> {
  /** `own`: its words and framing are the portfolio's. */
  source: WallSource | 'own';
  off: boolean;
}

/** The name of a coverage in both languages. */
export const groupTitle = (id: CoverageId): Bi => {
  const g = SERVICE_GROUPS.find((x) => x.id === id);
  return { es: g?.es ?? id, en: g?.en ?? id };
};

/** Every photo of the selected work, the services pages and the slideshow, each once. */
export function sitePhotos(c: Pick<SiteContent, 'work' | 'services' | 'hero'>): SitePhoto[] {
  const out = new Map<string, SitePhoto>();
  const add = (p: SitePhoto) => p.img?.src && !out.has(p.img.src) && out.set(p.img.src, p);
  for (const p of c.work.pieces) piecePhotos(p).forEach((img, i) => add({ img, title: p.title, meta: p.meta, source: i ? 'series' : 'work' }));
  for (const { id } of COVERAGES) for (const img of c.services[id]) add({ img, title: groupTitle(id), source: 'page' });
  for (const s of c.hero.slides) add({ img: s.img, title: s.caption, source: 'hero' });
  return [...out.values()];
}

/** The wall in its order, with the ones that are hidden. */
export function wallItems(c: SiteContent): WallItem[] {
  const site = new Map(sitePhotos(c).map((p) => [p.img.src, p]));
  return c.portfolio.wall.map((w) => {
    const from = w.linked ? site.get(w.img.src) : undefined;
    return { ...(from ?? { img: w.img, title: w.caption, meta: w.meta, source: 'own' as const }), off: !!w.off };
  });
}

/** The photos visitors see, the opening one first. */
export const visibleWall = (c: SiteContent) => wallItems(c).filter((w) => !w.off);

/** A photo of the site as it goes on the wall. */
export const linkedPhoto = ({ img, title, meta }: SitePhoto): WallPhoto => ({ img, caption: title, ...(meta ? { meta } : {}), linked: true });

/** A photo was replaced in its part of the site: the new one takes its place on the wall, unless the old one is still somewhere. */
export function replaceOnWall(c: SiteContent, src: string, img: Img) {
  if (src === img.src || sitePhotos(c).some((p) => p.img.src === src)) return;
  const wall = c.portfolio.wall;
  const at = wall.findIndex((w) => w.linked && w.img.src === src);
  if (at < 0) return;
  if (wall.some((w) => w.img.src === img.src)) wall.splice(at, 1);
  else wall[at].img = img;
}

/** How the portfolio was saved until December 2026: the whole site was on it, less what was hidden. */
interface OldPortfolio {
  photos?: { img: Img; caption: Bi }[];
  hidden?: string[];
  lead?: string;
}

/** The old portfolio as a wall: the same photos in the same order, and the hidden ones still hidden. */
function wallFromOld(c: Pick<SiteContent, 'work' | 'services' | 'hero'>, old: OldPortfolio): WallPhoto[] {
  const site = sitePhotos(c);
  const inWork = site.filter((p) => p.source === 'work' || p.source === 'series');
  const all: WallPhoto[] = [];
  const seen = new Set<string>();
  const add = (w: WallPhoto) => {
    if (!w.img?.src || seen.has(w.img.src)) return;
    seen.add(w.img.src);
    all.push(old.hidden?.includes(w.img.src) ? { ...w, off: true } : w);
  };
  inWork.map(linkedPhoto).forEach(add);
  old.photos?.forEach((o) => add({ img: o.img, caption: o.caption }));
  site.map(linkedPhoto).forEach(add);
  // it opened with the one picked, or else with the first wide one
  let lead = all.findIndex((w) => !w.off && w.img.src === old.lead);
  if (lead < 0) lead = all.findIndex((w) => !w.off && w.img.w >= w.img.h);
  return lead > 0 ? [all[lead], ...all.filter((_, i) => i !== lead)] : all;
}

/** The portfolio ready to use or to save, from any version of it: the words kept with each linked photo are put up to date. */
export function settledPortfolio(c: Pick<SiteContent, 'work' | 'services' | 'hero'>, saved?: Partial<PortfolioContent> & OldPortfolio): PortfolioContent {
  const site = new Map(sitePhotos(c).map((p) => [p.img.src, p]));
  return {
    intro: saved?.intro ?? c.work.intro,
    wall: (saved?.wall ?? wallFromOld(c, saved ?? {})).map((w) => {
      const from = w.linked && site.get(w.img.src);
      return from ? { ...linkedPhoto(from), ...(w.off ? { off: true } : {}) } : w;
    }),
  };
}
