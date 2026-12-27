import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoRows, ratioOf } from '../src/lib/photo-rows.ts';

const P = 2 / 3;
const L = 3 / 2;
const split = (r: number[]) => photoRows(r).map((x) => x.items);

test('portraits share a row and landscapes pair up', () => {
  assert.deepEqual(split([P, P, P, L, L]), [[0, 1, 2], [3, 4]]);
  assert.deepEqual(split([L, P, L, L]), [[0, 1], [2, 3]]);
});

test('every photo appears once, in order', () => {
  const ratios = [L, P, 1, 4 / 3, 3, P, L, 16 / 9, P];
  assert.deepEqual(split(ratios).flat(), ratios.map((_, i) => i));
  for (const row of photoRows(ratios)) assert.ok(Math.abs(row.sum - row.items.reduce((s, i) => s + ratios[i], 0)) < 1e-9);
});

test('empty lists, single photos and photos without a size', () => {
  assert.deepEqual(photoRows([]), []);
  assert.deepEqual(split([P]), [[0]]);
  assert.equal(ratioOf({ w: 0, h: 0 }), 1.5);
  assert.equal(ratioOf({ w: 3200, h: 4800 }), P);
});
