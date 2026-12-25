import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUNICIPALITIES, fareOf, freeSanSalvador, normalizeTravel, raiseFares, travelLineId, travelLinePlace } from '../src/lib/travel.ts';

const t = normalizeTravel(null);

test('there are 44 municipalities, each with its own id and an agreed fare', () => {
  assert.equal(new Set(MUNICIPALITIES.map((m) => m.id)).size, 44);
  const count = (cents: number) => MUNICIPALITIES.filter((m) => m.cents === cents).length;
  assert.deepEqual([0, 2000, 4000, 6000].map(count), [8, 13, 19, 4]);
});

test('only La Paz and San Salvador are free', () => {
  const free = MUNICIPALITIES.filter((m) => fareOf(m.id, t) === 0);
  assert.deepEqual([...new Set(free.map((m) => m.dept))].sort(), ['La Paz', 'San Salvador']);
  assert.equal(free.length, MUNICIPALITIES.filter((m) => ['La Paz', 'San Salvador'].includes(m.dept)).length);
  assert.equal(fareOf('chalatenango-sur', t), 4000);
  assert.equal(fareOf('nowhere', t), 0);
});

test('stored fares win, stay in range, and one municipality can differ from its department', () => {
  const s = normalizeTravel({ 'usulutan-oeste': { cents: 1500, free: false }, 'morazan-sur': { cents: -5 } });
  assert.equal(s['usulutan-oeste'].cents, 1500);
  assert.equal(s['usulutan-este'].cents, 2000);
  assert.deepEqual(s['morazan-sur'], { cents: 0 });
  assert.equal(Object.keys(s).length, 44);
});

test('fares saved by department still count', () => {
  const s = normalizeTravel({ 'santa-ana': { cents: 2500, free: true } });
  assert.deepEqual(s['santa-ana-oeste'], { cents: 2500 });
});

test('raising the fares leaves the ones changed in the Studio alone', () => {
  const s = raiseFares({ 'la-libertad-sur': { cents: 1000, free: false }, 'santa-ana': { cents: 2000, free: false }, 'usulutan-oeste': { cents: 1500, free: false }, 'la-union-sur': { cents: 2000, free: true } });
  assert.deepEqual(s['la-libertad-sur'], { cents: 2000 });
  assert.equal(s['santa-ana-oeste'].cents, 4000);
  assert.equal(s['usulutan-oeste'].cents, 1500);
  assert.deepEqual(s['la-union-sur'], { cents: 2000 });
  assert.equal(s['morazan-sur'].cents, 6000);
  assert.equal(s['la-paz-este'].cents, 0);
});

test('San Salvador is free whatever was saved, and the rest stays', () => {
  const s = freeSanSalvador({ 'san-salvador-sur': { cents: 2000, free: false }, 'usulutan-oeste': { cents: 1500, free: false } });
  assert.deepEqual(s['san-salvador-sur'], { cents: 0 });
  assert.equal(s['usulutan-oeste'].cents, 1500);
});

test('a travel line remembers its municipality', () => {
  assert.equal(travelLinePlace(travelLineId('la-union-sur')), 'la-union-sur');
  assert.equal(travelLinePlace('boda-clasica'), null);
  assert.equal(travelLinePlace(null), null);
});
