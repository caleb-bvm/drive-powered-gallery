import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUNICIPALITIES, fareOf, freeSanSalvador, normalizeTravel, quoteFare, raiseFares, travelLineId, travelLinePlace, travelList } from '../src/lib/travel.ts';

const t = normalizeTravel(null);

test('there are 44 municipalities, each with its own id and an agreed fare', () => {
  assert.equal(new Set(MUNICIPALITIES.map((m) => m.id)).size, 44);
  const count = (cents: number) => MUNICIPALITIES.filter((m) => m.cents === cents).length;
  assert.deepEqual([0, 2000, 4000, 6000].map(count), [8, 13, 19, 4]);
});

test('events are free in the Central and Paracentral zones, portraits only in La Paz and San Salvador', () => {
  const events = travelList('event', t);
  assert.deepEqual(events.free, ['La Paz', 'San Salvador', 'La Libertad', 'San Vicente', 'Cuscatlán', 'Chalatenango', 'Cabañas']);
  assert.equal(events.paid.flatMap((d) => d.places).length, 21);
  const portraits = travelList('portrait', t);
  assert.deepEqual(portraits.free, ['La Paz', 'San Salvador']);
  assert.equal(portraits.paid.flatMap((d) => d.places).length, 36);
});

test('a quote with only portraits pays as a portrait', () => {
  assert.equal(quoteFare('chalatenango-sur', ['retratos'], t), 4000);
  assert.equal(quoteFare('chalatenango-sur', ['retratos', 'bodas'], t), 0);
  assert.equal(quoteFare('la-union-sur', [], t), 6000);
  assert.equal(fareOf('nowhere', 'event', t), 0);
});

test('stored fares win, stay in range, and one municipality can differ from its department', () => {
  const s = normalizeTravel({ 'usulutan-oeste': { cents: 1500, free: false }, 'morazan-sur': { cents: -5, free: 'x' } });
  assert.equal(s['usulutan-oeste'].cents, 1500);
  assert.equal(s['usulutan-este'].cents, 2000);
  assert.deepEqual(s['morazan-sur'], { cents: 0, free: false });
  assert.equal(Object.keys(s).length, 44);
});

test('fares saved by department still count', () => {
  const s = normalizeTravel({ 'santa-ana': { cents: 2500, free: true } });
  assert.deepEqual(s['santa-ana-oeste'], { cents: 2500, free: true });
});

test('raising the fares leaves the ones changed in the Studio alone', () => {
  const s = raiseFares({ 'la-libertad-sur': { cents: 1000, free: false }, 'santa-ana': { cents: 2000, free: false }, 'usulutan-oeste': { cents: 1500, free: false }, 'la-union-sur': { cents: 2000, free: true } });
  assert.deepEqual(s['la-libertad-sur'], { cents: 2000, free: false });
  assert.equal(s['santa-ana-oeste'].cents, 4000);
  assert.equal(s['usulutan-oeste'].cents, 1500);
  assert.deepEqual(s['la-union-sur'], { cents: 2000, free: true });
  assert.equal(s['morazan-sur'].cents, 6000);
  assert.equal(s['la-paz-este'].cents, 0);
});

test('San Salvador is free whatever was saved, and the rest stays', () => {
  const s = freeSanSalvador({ 'san-salvador-sur': { cents: 2000, free: false }, 'usulutan-oeste': { cents: 1500, free: false } });
  assert.deepEqual(s['san-salvador-sur'], { cents: 0, free: true });
  assert.equal(s['usulutan-oeste'].cents, 1500);
});

test('a travel line remembers its municipality', () => {
  assert.equal(travelLinePlace(travelLineId('la-union-sur')), 'la-union-sur');
  assert.equal(travelLinePlace('boda-clasica'), null);
  assert.equal(travelLinePlace(null), null);
});
