import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTENT, type SiteContent } from '../src/lib/content-types.ts';
import { linkedPhoto, replaceOnWall, settledPortfolio, sitePhotos, visibleWall, wallItems } from '../src/lib/portfolio.ts';
import { siteChanges } from '../src/lib/site-changes.ts';

const bi = (es: string) => ({ es, en: '' });
const wide = (src: string) => ({ src, w: 3, h: 2 });
const tall = (src: string) => ({ src, w: 2, h: 3 });
const site = (): SiteContent => {
  const c = structuredClone(DEFAULT_CONTENT);
  c.work.pieces = [{ img: tall('w1'), title: bi('Uno'), meta: bi('Retrato'), slug: 'uno', photos: [wide('s1')] }, { img: wide('w2'), title: bi('Dos'), meta: bi('') }];
  c.services = { bodas: [wide('b1'), wide('own2')], xv: [], eventos: [], retratos: [] };
  c.hero.slides = [{ img: wide('h1'), caption: bi('Portada') }, { img: wide('b1'), caption: bi('') }];
  return c;
};
const srcs = (list: { img: { src: string } }[]) => list.map((x) => x.img.src);

test('the portfolio as it was saved before keeps its photos, their order and what was hidden', () => {
  const c = site();
  const old = { intro: bi('Línea'), photos: [{ img: wide('own1'), caption: bi('Mía') }, { img: wide('own2'), caption: bi('Otra') }], hidden: ['w2', 'own1'] };
  c.portfolio = settledPortfolio(c, old);
  // the first wide one opened the page
  assert.deepEqual(srcs(c.portfolio.wall), ['s1', 'w1', 'w2', 'own1', 'own2', 'b1', 'h1']);
  assert.deepEqual(srcs(visibleWall(c)), ['s1', 'w1', 'own2', 'b1', 'h1']);
  assert.deepEqual(wallItems(c).map((w) => w.source), ['series', 'work', 'work', 'own', 'own', 'page', 'hero']);
  assert.equal(settledPortfolio(c, { ...old, lead: 'h1' }).wall[0].img.src, 'h1');
  // a hidden one could not open it
  assert.equal(settledPortfolio(c, { ...old, lead: 'w2' }).wall[0].img.src, 's1');
  assert.deepEqual(settledPortfolio(c, c.portfolio), c.portfolio);
});

test('a photo added elsewhere stays out until it is chosen, and one taken out elsewhere stays', () => {
  const c = site();
  c.portfolio = settledPortfolio(c);
  const n = c.portfolio.wall.length;
  c.services.xv.push(wide('x1'));
  assert.equal(visibleWall(c).length, n);
  c.portfolio.wall.push(linkedPhoto(sitePhotos(c).find((p) => p.img.src === 'x1')!));
  assert.equal(visibleWall(c).at(-1)!.title.es, 'XV años');
  c.work.pieces[1].title = bi('Nuevo');
  assert.equal(wallItems(c).find((w) => w.img.src === 'w2')!.title.es, 'Nuevo');
  c.portfolio = settledPortfolio(c, c.portfolio);
  c.work.pieces.splice(1, 1);
  assert.deepEqual(wallItems(c).filter((w) => w.img.src === 'w2').map((w) => [w.title.es, w.source]), [['Nuevo', 'own']]);
});

test('a photo replaced in its section is replaced on the wall, never twice', () => {
  const c = site();
  c.portfolio = settledPortfolio(c);
  const n = c.portfolio.wall.length;
  c.work.pieces[1].img = wide('new');
  replaceOnWall(c, 'w2', wide('new'));
  assert.ok(srcs(c.portfolio.wall).includes('new') && !srcs(c.portfolio.wall).includes('w2'));
  // still on the slideshow
  c.services.bodas[0] = wide('b2');
  replaceOnWall(c, 'b1', wide('b2'));
  assert.ok(srcs(c.portfolio.wall).includes('b1'));
  c.hero.slides[0].img = wide('new');
  replaceOnWall(c, 'h1', wide('new'));
  assert.equal(c.portfolio.wall.length, n - 1);
});

test('what changes on the portfolio is told', () => {
  const was = site();
  was.portfolio = settledPortfolio(was);
  const say = (fn: (d: SiteContent) => void) => {
    const d = structuredClone(was);
    fn(d);
    return siteChanges(was, d).filter((x) => x.tab === 'portfolio').map((x) => x.text);
  };
  assert.deepEqual(say((d) => d.portfolio.wall.reverse()), ['New order of photos']);
  assert.deepEqual(say((d) => (d.portfolio.wall[1].off = true)), ['1 photo hidden']);
  assert.deepEqual(say((d) => d.portfolio.wall.push({ img: wide('z'), caption: bi('') })), ['1 photo added']);
  assert.deepEqual(say((d) => d.portfolio.wall.splice(0, 1)), ['1 photo removed']);
});
