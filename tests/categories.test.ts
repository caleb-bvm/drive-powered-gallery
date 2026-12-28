import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_CATEGORIES, CATEGORY_GROUPS, categoryLabel, followType, groupCategories, slugify } from '../src/lib/categories.ts';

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

/** Types a text letter by letter, as in the Studio. */
const type = (from: { es: string; en: string }, text: string) => {
  let v = from;
  for (let i = 1; i <= text.length; i++) v = { es: text.slice(0, i), en: followType(v, text.slice(0, i)) };
  return v.en;
};

test('choosing a type in Spanish brings its English, with the year', () => {
  const empty = { es: '', en: '' };
  assert.equal(followType(empty, 'Boda'), 'Wedding');
  assert.equal(followType({ es: 'Boda', en: 'Wedding' }, 'Boda, 2026'), 'Wedding, 2026');
  assert.equal(followType({ es: 'Paisaje, 2026', en: 'Landscape, 2026' }, 'Bautizo'), 'Baptism');
  assert.equal(followType(empty, 'arquitectura 2025'), 'Architecture 2025');
  assert.equal(followType(empty, 'Dulces 16, 2026'), 'Sweet sixteen, 2026');
  assert.equal(type(empty, 'Boda civil, 2026'), 'Civil wedding, 2026');
  assert.equal(type(empty, 'Dulces 16, 2026'), 'Sweet sixteen, 2026');
  assert.equal(type(empty, 'Retrato, 2026'), 'Portrait, 2026');
});

test('an English written by hand stays until another type is chosen', () => {
  const own = { es: 'Boda, 2025', en: 'Beach wedding, 2025' };
  assert.equal(followType(own, 'Boda, 2026'), 'Beach wedding, 2026');
  assert.equal(followType(own, 'Boda en la playa, 2025'), 'Beach wedding, 2025');
  assert.equal(followType(own, 'Paisaje, 2025'), 'Landscape, 2025');
});

test('a type outside the list leaves no wrong English behind', () => {
  assert.equal(type({ es: '', en: '' }, 'Arte urbano, 2026'), '');
  assert.equal(followType({ es: 'Boda', en: 'Wedding' }, ''), '');
});

test('own categories count, and without an English name keep the Spanish', () => {
  const own = [
    { id: 'autos', es: 'Autos clásicos', en: 'Classic cars', group: 'custom' as const },
    { id: 'ferias', es: 'Ferias', en: '', group: 'custom' as const },
  ];
  assert.equal(followType({ es: '', en: '' }, 'Autos clasicos, 2026', own), 'Classic cars, 2026');
  assert.equal(followType({ es: '', en: '' }, 'Ferias, 2026', own), 'Ferias, 2026');
});
