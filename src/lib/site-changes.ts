/*
 * What is different between the site as it is published and as it is being
 * edited, in the words of the Studio. It is what the photographer reads before publishing.
 */
import type { Bi, Img, SiteContent } from '@/lib/content-types';
import type { CoverageId } from '@/lib/coverage';

export type SiteTab = 'hero' | 'work' | 'services' | 'portfolio' | 'about' | 'contact';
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

export function siteChanges(was: SiteContent, now: SiteContent): Change[] {
  const out: Change[] = [];
  const add = (tab: SiteTab, list: string[]) => list.forEach((t) => out.push({ tab, text: t[0].toUpperCase() + t.slice(1) }));
  add('hero', [
    ...words({ ...was.hero }, { ...now.hero }, { title: 'title', line: 'line under the title' }),
    ...photos(was.hero.slides.map((s) => ({ img: s.img, words: s.caption })), now.hero.slides.map((s) => ({ img: s.img, words: s.caption })), 'slide', 'slides'),
  ]);
  const pieces = (c: SiteContent): Item[] => c.work.pieces.map(({ img, title, meta, intro, slug, photos: p }) => ({ img, words: [title, meta, intro ?? ({ es: '', en: '' } satisfies Bi), slug ?? '', p ?? []] }));
  add('work', [...words({ ...was.work }, { ...now.work }, { intro: 'line on the home page' }), ...photos(pieces(was), pieces(now), 'piece', 'pieces').map((t) => t.replace('with new words', 'with new words or series'))]);
  for (const id of Object.keys(PAGES) as CoverageId[]) add('services', photos(bare(was.services[id]), bare(now.services[id]), 'photo', 'photos').map((t) => `${PAGES[id]}: ${t}`));
  add('portfolio', [
    ...words({ ...was.portfolio }, { ...now.portfolio }, { intro: 'line under the title', lead: 'opening photo', hidden: 'which photos are shown' }),
    ...photos(was.portfolio.photos.map((p) => ({ img: p.img, words: p.caption })), now.portfolio.photos.map((p) => ({ img: p.img, words: p.caption })), 'photo', 'photos'),
  ]);
  add('about', words({ ...was.about }, { ...now.about }, { title: 'title', p1: 'first paragraph', p2: 'second paragraph', portrait: 'portrait' }));
  add('contact', words({ ...was.contact }, { ...now.contact }, { heading: 'heading', phone: 'phone', email: 'email', instagram: 'Instagram', location: 'place' }));
  return out;
}
