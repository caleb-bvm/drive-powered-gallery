/*
 * What is different between the site as it is published and as it is being
 * edited, in the words of the Studio. It is what the photographer reads before publishing.
 */
import { piecePhotos, type Bi, type Img, type Piece, type SiteContent } from './content-types.ts';
import { CONTRAST_NAMES, lookOf, MODE_NAMES, presetOf, STYLE_NAMES, type SiteUi } from './interface.ts';
import type { CoverageId } from '@/lib/coverage';

export type SiteTab = 'look' | 'hero' | 'work' | 'services' | 'portfolio' | 'about' | 'contact';
const PAGES: Record<CoverageId, string> = { bodas: 'Weddings', xv: 'XV años', eventos: 'Events', retratos: 'Portraits' };

export interface Change {
  tab: SiteTab;
  text: string;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const focusOf = (i: Img) => i.focus ?? null;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

interface Item {
  img: Img;
  /** Everything of it that isn't its photo. */
  words?: unknown;
}

function photos(was: Item[], now: Item[], one: string, more: string): string[] {
  const before = new Map(was.map((x) => [x.img.src, x]));
  const after = new Set(now.map((x) => x.img.src));
  const kept = now.filter((x) => before.has(x.img.src));
  const added = now.length - kept.length;
  const gone = was.filter((x) => !after.has(x.img.src)).length;
  const framed = kept.filter((x) => !same(focusOf(before.get(x.img.src)!.img), focusOf(x.img))).length;
  const written = kept.filter((x) => !same(before.get(x.img.src)!.words ?? null, x.words ?? null)).length;
  const order = !same(kept.map((x) => x.img.src), was.filter((x) => after.has(x.img.src)).map((x) => x.img.src));
  return [
    added && `${many(added, one, more)} added`,
    gone && `${many(gone, one, more)} removed`,
    order && `new order of ${more}`,
    framed && `${many(framed, one, more)} framed again`,
    written && `${many(written, one, more)} with new words`,
  ].filter((x): x is string => !!x);
}

const words = (was: Record<string, unknown>, now: Record<string, unknown>, names: Record<string, string>) => Object.keys(names).filter((k) => !same(was[k] ?? null, now[k] ?? null)).map((k) => names[k]);
const bare = (list: Img[]): Item[] => list.map((img) => ({ img }));

/** The words of a linked photo change in its own part of the site, and are told there. */
const wall = (c: SiteContent): Item[] => c.portfolio.wall.map((p) => (p.linked ? { img: { ...p.img, focus: undefined } } : { img: p.img, words: p.caption }));

function turnedOnWall(was: SiteContent, now: SiteContent): string[] {
  const before = new Map(was.portfolio.wall.map((p) => [p.img.src, !!p.off]));
  const turned = now.portfolio.wall.filter((p) => before.has(p.img.src) && before.get(p.img.src) !== !!p.off);
  const off = turned.filter((p) => p.off).length;
  const on = turned.length - off;
  return [off && `${many(off, 'photo', 'photos')} hidden`, on && `${many(on, 'photo', 'photos')} shown`].filter((x): x is string => !!x);
}

function look(was: SiteUi | undefined, now: SiteUi | undefined): string[] {
  const [a, b] = [lookOf(was), lookOf(now)];
  const recoloured = a.color !== b.color || a.style !== b.style;
  const preset = presetOf(b);
  return [
    !was?.expressive !== !now?.expressive && `Material 3 Expressive ${now?.expressive ? 'on' : 'off'}`,
    recoloured && (preset ? `colours: ${preset.name}` : a.color !== b.color && `colour: ${b.color}`),
    recoloured && !preset && a.style !== b.style && `style: ${STYLE_NAMES[b.style].name}`,
    a.mode !== b.mode && `light or dark: ${MODE_NAMES[b.mode]}`,
    a.contrast !== b.contrast && `contrast: ${CONTRAST_NAMES[b.contrast]}`,
  ].filter((x): x is string => !!x);
}

export function siteChanges(was: SiteContent, now: SiteContent): Change[] {
  const out: Change[] = [];
  const add = (tab: SiteTab, list: string[]) => list.forEach((t) => out.push({ tab, text: t[0].toUpperCase() + t.slice(1) }));
  add('look', look(was.ui, now.ui));
  if (!was.staticOff !== !now.staticOff) add('look', [`static between pages ${now.staticOff ? 'off' : 'on'}`]);
  if (!was.powerOff !== !now.powerOff) add('look', [`television on entering ${now.powerOff ? 'off' : 'on'}`]);
  add('hero', [
    ...words({ ...was.hero }, { ...now.hero }, { title: 'title', line: 'subtitle' }),
    ...photos(was.hero.slides.map((s) => ({ img: s.img, words: s.caption })), now.hero.slides.map((s) => ({ img: s.img, words: s.caption })), 'slide', 'slides'),
  ]);
  if (!was.xmasOff !== !now.xmasOff) add('hero', [now.xmasOff ? 'Christmas effects off' : 'Christmas effects on']);
  // a piece with another cover is still the same piece
  const covers = new Set(was.work.pieces.map((p) => p.img.src));
  const nowCovers = new Set(now.work.pieces.map((p) => p.img.src));
  const left = was.work.pieces.filter((p) => !nowCovers.has(p.img.src));
  /** The covers that were, of the pieces that have another one now. */
  const changed = new Set<string>();
  const cover = (p: Piece): Img => {
    if (covers.has(p.img.src)) return p.img;
    const own = new Set(piecePhotos(p).map((x) => x.src));
    const at = left.findIndex((x) => piecePhotos(x).some((y) => own.has(y.src)));
    if (at < 0) return p.img;
    const [old] = left.splice(at, 1);
    changed.add(old.img.src);
    return old.img;
  };
  const item = (p: Piece, img: Img): Item => {
    const list = piecePhotos(p).map((x) => x.src);
    return { img, words: [p.title, p.meta, p.intro ?? ({ es: '', en: '' } satisfies Bi), p.slug ?? '', changed.has(img.src) ? list.sort() : list] };
  };
  const after = now.work.pieces.map((p) => item(p, cover(p)));
  const before = was.work.pieces.map((p) => item(p, p.img));
  add('work', [...words({ ...was.work }, { ...now.work }, { intro: 'line on the home page' }), ...photos(before, after, 'piece', 'pieces').map((t) => t.replace('with new words', 'with new words or series')), ...(changed.size ? [`${many(changed.size, 'piece', 'pieces')} with another cover`] : [])]);
  if (!was.servicesOff?.prices !== !now.servicesOff?.prices) add('services', [now.servicesOff?.prices ? 'prices hidden' : 'prices shown']);
  for (const id of Object.keys(PAGES) as CoverageId[]) {
    const turned = (k: 'cover' | 'photos', name: string) => {
      const off = !!now.servicesOff?.[k]?.includes(id);
      return off === !!was.servicesOff?.[k]?.includes(id) ? [] : [`${name} ${off ? 'hidden' : 'shown'}`];
    };
    add('services', [...turned('cover', 'cover photo'), ...turned('photos', 'all photos'), ...photos(bare(was.services[id]), bare(now.services[id]), 'photo', 'photos')].map((t) => `${PAGES[id]}: ${t}`));
  }
  add('portfolio', [
    ...words({ ...was.portfolio }, { ...now.portfolio }, { intro: 'subtitle' }),
    ...photos(wall(was), wall(now), 'photo', 'photos'),
    ...turnedOnWall(was, now),
  ]);
  add('about', words({ ...was.about }, { ...now.about }, { title: 'title', p1: 'first paragraph', p2: 'second paragraph', portrait: 'portrait' }));
  add('contact', words({ ...was.contact }, { ...now.contact }, { heading: 'heading', phone: 'phone', email: 'email', instagram: 'Instagram', location: 'place' }));
  return out;
}
