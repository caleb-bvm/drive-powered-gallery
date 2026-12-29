import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_CATEGORIES, CATEGORY_GROUPS, categoryLabel, changeMeta, groupCategories, metaType, metaYear, slugify, typesInUse } from '../src/lib/categories.ts';

test('built-in ids are unique, url-safe and keep the original album types', () => {
  const ids = BUILTIN_CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
  for (const old of ['wedding', 'xv', 'portrait', 'family', 'commercial']) assert.ok(ids.includes(old), old);
  assert.ok(!ids.includes('other'));
});

test('every built-in has both names and a known group', () => {
  const groups = new Set(CATEGORY_GROUPS.map((g) => g.id));
  for (const c of BUILTIN_CATEGORIES) {
    assert.ok(c.es.trim() && c.en.trim(), c.id);
    assert.ok(groups.has(c.group) && c.group !== 'custom', c.id);
  }
});

test('labels follow the locale and fall back sensibly', () => {
  assert.equal(categoryLabel('wedding', 'es'), 'Boda');
  assert.equal(categoryLabel('wedding', 'en'), 'Wedding');
  assert.equal(categoryLabel('gone', 'es'), 'Sesión');
  assert.equal(categoryLabel('other', 'en'), 'Session');
  const custom = [{ id: 'autos', es: 'Autos clásicos', en: '', group: 'custom' as const }];
  assert.equal(categoryLabel('autos', 'en', custom), 'Autos clásicos');
});

test('groups keep display order and skip empty ones', () => {
  const g = groupCategories(BUILTIN_CATEGORIES);
  assert.deepEqual(g.map((x) => x.id), ['celebrations', 'people', 'events', 'commercial', 'places', 'art']);
});

test('slugify strips accents and symbols', () => {
  assert.equal(slugify('Fotografía de Autos  Clásicos!'), 'fotografia-de-autos-clasicos');
  assert.equal(slugify('¿¿??'), '');
});

test('category and year are read apart, however they were written', () => {
  const read = (es: string) => [metaType({ es, en: '' }).es, metaYear({ es, en: '' })];
  assert.deepEqual(read('Boda, 2026'), ['Boda', '2026']);
  assert.deepEqual(read('arquitectura 2025'), ['arquitectura', '2025']);
  assert.deepEqual(read('Dulces 16, 2026'), ['Dulces 16', '2026']);
  assert.deepEqual(read('Dulces 16'), ['Dulces 16', '']);
  assert.deepEqual(read('Documental'), ['Documental', '']);
  assert.deepEqual(read('2026'), ['', '2026']);
  assert.deepEqual(read(''), ['', '']);
});

test('changing one leaves the other, in both languages', () => {
  const was = { es: 'Boda en la playa, 2025', en: 'Beach wedding, 2025' };
  assert.deepEqual(changeMeta(was, { year: '2026' }), { es: 'Boda en la playa, 2026', en: 'Beach wedding, 2026' });
  assert.deepEqual(changeMeta(was, { year: '' }), { es: 'Boda en la playa', en: 'Beach wedding' });
  assert.deepEqual(changeMeta(was, { type: { es: 'Paisaje', en: 'Landscape' } }), { es: 'Paisaje, 2025', en: 'Landscape, 2025' });
  assert.deepEqual(changeMeta(was, { type: { es: '', en: '' } }), { es: '2025', en: '2025' });
  assert.deepEqual(changeMeta({ es: '', en: '' }, { type: { es: 'Ferias', en: '' } }), { es: 'Ferias', en: 'Ferias' });
  assert.deepEqual(changeMeta({ es: 'Boda', en: '' }, { year: '2026' }), { es: 'Boda, 2026', en: '' });
});

test('the categories in use come once each, the most used first', () => {
  const p = (es: string, en: string) => ({ meta: { es, en } });
  assert.deepEqual(typesInUse([p('Retrato, 2026', 'Portrait, 2026'), p('Paisaje, 2026', 'Landscape, 2026'), p('paisaje 2025', ''), p('', '')]), [
    { es: 'Paisaje', en: 'Landscape' },
    { es: 'Retrato', en: 'Portrait' },
  ]);
});
