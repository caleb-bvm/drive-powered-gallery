import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEPARTMENTS, fareOf, normalizeTravel, quoteFare, travelLineId, travelLinePlace, travelZones } from '../src/lib/travel.ts';

const t = normalizeTravel(null);

test('portraits pay by zone, up to $40', () => {
  assert.equal(new Set(DEPARTMENTS.map((d) => d.id)).size, 14);
  assert.deepEqual(travelZones('portrait', t).map((z) => [z.cents, z.departments.length]), [[0, 1], [1000, 5], [2000, 6], [4000, 2]]);
});

test('events use the same fares, free in the Central and Paracentral zones', () => {
  assert.deepEqual(travelZones('event', t), [
    { cents: 0, departments: ['La Paz', 'San Salvador', 'La Libertad', 'San Vicente', 'Cuscatlán', 'Chalatenango', 'Cabañas'] },
    { cents: 1000, departments: ['Usulután'] },
    { cents: 2000, departments: ['Sonsonate', 'Santa Ana', 'Ahuachapán', 'San Miguel'] },
    { cents: 4000, departments: ['Morazán', 'La Unión'] },
  ]);
});

test('a quote with only portraits pays as a portrait', () => {
  assert.equal(quoteFare('chalatenango', ['retratos'], t), 2000);
  assert.equal(quoteFare('chalatenango', ['retratos', 'bodas'], t), 0);
  assert.equal(quoteFare('la-union', [], t), 4000);
  assert.equal(fareOf('nowhere', 'event', t), 0);
});

test('stored fares win and stay in range', () => {
  const s = normalizeTravel({ usulutan: { cents: 1500, free: true }, morazan: { cents: -5, free: 'x' } });
  assert.deepEqual(s.usulutan, { cents: 1500, free: true });
  assert.deepEqual(s.morazan, { cents: 0, free: false });
  assert.equal(Object.keys(s).length, 14);
});

test('a travel line remembers its department', () => {
  assert.equal(travelLinePlace(travelLineId('la-union')), 'la-union');
  assert.equal(travelLinePlace('boda-clasica'), null);
  assert.equal(travelLinePlace(null), null);
});
