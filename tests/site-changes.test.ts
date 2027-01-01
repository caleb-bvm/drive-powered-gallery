import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteChanges } from '../src/lib/site-changes.ts';
import { DEFAULT_CONTENT, doorPhotos, piecePhotos, servicePhotos, setPiecePhotos } from '../src/lib/content-types.ts';

const edit = (fn: (d: typeof DEFAULT_CONTENT) => void) => {
  const d = structuredClone(DEFAULT_CONTENT);
  fn(d);
  return siteChanges(DEFAULT_CONTENT, d).map((c) => `${c.tab}: ${c.text}`);
};

test('nothing edited, nothing said', () => assert.deepEqual(edit(() => {}), []));

test('words, photos and their order are told apart', () => {
  assert.deepEqual(edit((d) => (d.hero.title.es = 'Otra')), ['hero: Title']);
  assert.deepEqual(edit((d) => d.hero.slides.reverse()), ['hero: New order of slides']);
  assert.deepEqual(edit((d) => d.hero.slides.splice(0, 1)), ['hero: 1 slide removed']);
  assert.deepEqual(edit((d) => (d.hero.slides[0].img.focus = { x: 10, y: 20 })), ['hero: 1 slide framed again']);
  assert.deepEqual(edit((d) => (d.work.pieces[1].title.es = 'x')), ['work: 1 piece with new words or series']);
  assert.deepEqual(edit((d) => d.services.bodas.push({ src: '/a', w: 3, h: 2 })), ['services: Weddings: 1 photo added']);
  assert.deepEqual(edit((d) => (d.contact.phone = '1')), ['contact: Phone']);
});

const img = (src: string) => ({ src, w: 3, h: 2 });

test('the cover is the first photo of a piece, and is there once', () => {
  const p = { img: img('a'), title: { es: '', en: '' }, meta: { es: '', en: '' }, photos: [img('b'), img('a'), img('c')] };
  assert.deepEqual(piecePhotos(p).map((x) => x.src), ['a', 'b', 'c']);
  setPiecePhotos(p, [img('c'), img('a'), img('b')]);
  assert.equal(p.img.src, 'c');
  assert.deepEqual(piecePhotos(p).map((x) => x.src), ['c', 'a', 'b']);
  setPiecePhotos(p, []);
  assert.equal(p.img.src, 'c');
});

test('a piece with another cover is not told as a new piece', () => {
  const was = structuredClone(DEFAULT_CONTENT);
  was.work.pieces[1].photos = [img('b'), img('c')];
  const say = (fn: (d: typeof was) => void) => {
    const d = structuredClone(was);
    fn(d);
    return siteChanges(was, d).map((c) => c.text);
  };
  const p = was.work.pieces[1];
  assert.deepEqual(say((d) => setPiecePhotos(d.work.pieces[1], [img('b'), p.img, img('c')])), ['1 piece with another cover']);
  assert.deepEqual(say((d) => setPiecePhotos(d.work.pieces[1], [p.img, img('c'), img('b')])), ['1 piece with new words or series']);
  assert.deepEqual(say((d) => d.work.pieces.splice(1, 1)), ['1 piece removed']);
});

test('what is turned off on the services is told, and its photos are kept', () => {
  assert.deepEqual(edit((d) => (d.servicesOff = { prices: true, cover: ['xv'], photos: ['bodas'] })), ['services: Prices hidden', 'services: Weddings: all photos hidden', 'services: XV años: cover photo hidden']);
  assert.deepEqual(edit((d) => (d.servicesOff = { prices: false, cover: [], photos: [] })), []);
  const d = structuredClone(DEFAULT_CONTENT);
  d.services = { bodas: [img('a'), img('b')], xv: [img('c'), img('d')], eventos: [img('e')], retratos: [] };
  d.servicesOff = { cover: ['xv'], photos: ['bodas'] };
  assert.deepEqual(servicePhotos(d, 'bodas'), { more: [] });
  assert.deepEqual(servicePhotos(d, 'xv'), { more: [img('d')] });
  assert.deepEqual(servicePhotos(d, 'eventos'), { cover: img('e'), more: [] });
  assert.deepEqual(doorPhotos(d, ['bodas', 'xv', 'eventos']), { xv: img('c'), eventos: img('e') });
  assert.deepEqual(doorPhotos(d, ['bodas', 'xv', 'retratos']), {});
});

test('Christmas is on until it is turned off, and the change is told', () => {
  assert.deepEqual(edit((d) => (d.xmasOff = false)), []);
  assert.deepEqual(edit((d) => (d.xmasOff = true)), ['hero: Christmas effects off']);
});

test('the static and the television are on until they are turned off, each on its own', () => {
  assert.deepEqual(edit((d) => ((d.staticOff = false), (d.powerOff = false))), []);
  assert.deepEqual(edit((d) => (d.staticOff = true)), ['look: Static between pages off']);
  assert.deepEqual(edit((d) => (d.powerOff = true)), ['look: Television on entering off']);
});
