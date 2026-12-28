import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteChanges } from '../src/lib/site-changes.ts';
import { DEFAULT_CONTENT } from '../src/lib/content-types.ts';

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
