import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUNICIPALITIES, TRAVEL_ZONES, DEPARTMENTS, calculatedFare, eventFare, eventFares, fareOf, fuelCents, normalizeTravel, portraitFare, quoteFare, travelLineId, travelLinePlace } from '../src/lib/travel.ts';

const t = normalizeTravel(null);

test('there are 44 municipalities in 14 departments, each with its own id', () => {
  assert.equal(MUNICIPALITIES.length, 44);
  assert.equal(new Set(MUNICIPALITIES.map((m) => m.id)).size, 44);
  assert.equal(DEPARTMENTS.length, 14);
  assert.ok(MUNICIPALITIES.every((m) => /^[a-z-]+$/.test(m.id) && m.km > 0));
});

test('fuel is priced per gallon for the round trip and rounded up to a dollar', () => {
  // 230 km × 12 L/100 km = 27.6 L = 7.291 gal × $4 = $29.16
  assert.ok(Math.abs(fuelCents(115, t) - 2916.46) < 0.1);
  assert.equal(calculatedFare(115, t), 3000);
  assert.equal(fareOf('santa-ana-oeste', t), 3000);
  assert.equal(calculatedFare(0, t), 0);
});

test('events travel free in the Central and Paracentral zones only', () => {
  assert.equal(eventFare('san-salvador-centro', t), 0);
  assert.equal(eventFare('cabanas-este', t), 0);
  assert.equal(eventFare('santa-ana-oeste', t), 3000);
  const { free, paid } = eventFares(t);
  assert.equal(free.length, 7);
  assert.equal(paid.flatMap((p) => p.places).length, 21);
});

test('typed fares win, and stored values are kept in range', () => {
  const s = normalizeTravel({ gallonCents: 490, litresPer100: 'x', places: { 'santa-ana-oeste': { km: 100, fareCents: 2500, free: false }, 'la-paz-este': { km: -4, fareCents: null, free: false } } });
  assert.equal(s.gallonCents, 490);
  assert.equal(s.litresPer100, 12);
  assert.equal(fareOf('santa-ana-oeste', s), 2500);
  assert.equal(s.places['la-paz-este'].km, 0);
  assert.equal(s.places['la-paz-este'].free, false);
  assert.equal(Object.keys(s.places).length, 44);
});

test('portraits keep their zones, and every department has one', () => {
  assert.deepEqual(TRAVEL_ZONES.flatMap((z) => z.departments).sort(), [...DEPARTMENTS].sort());
  assert.equal(portraitFare('la-paz-este'), 0);
  assert.equal(portraitFare('santa-ana-oeste'), 2000);
  assert.equal(quoteFare('santa-ana-oeste', ['retratos'], t), 2000);
  assert.equal(quoteFare('santa-ana-oeste', ['retratos', 'bodas'], t), 3000);
  assert.equal(quoteFare('santa-ana-oeste', [], t), 3000);
});

test('a travel line remembers its municipality', () => {
  assert.equal(travelLinePlace(travelLineId('la-union-sur')), 'la-union-sur');
  assert.equal(travelLinePlace('boda-clasica'), null);
  assert.equal(travelLinePlace(null), null);
});
