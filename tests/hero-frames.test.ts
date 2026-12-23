import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heroFrames, type Shape } from '../src/lib/hero-frames.ts';

const P = 2 / 3;
const L = 3 / 2;
const split = (r: number[], s: Shape) => heroFrames(r, s).map((f) => f.map((p) => p.item));

test('photos with the screen’s shape fill it alone', () => {
  assert.deepEqual(split([L, L, 16 / 9], 'wide'), [[0], [1], [2]]);
  assert.deepEqual(split([P, P], 'tall'), [[0], [1]]);
});

test('upright photos share a wide screen, wide ones share a phone', () => {
  assert.deepEqual(split([P, P, P], 'wide'), [[0, 1, 2]]);
  assert.deepEqual(split([L, P, L, P], 'wide'), [[0], [1, 3], [2]]);
  assert.deepEqual(split([L, L], 'tall'), [[0, 1]]);
  assert.deepEqual(split([P, P, P, P], 'wide'), [[0, 1], [2, 3]]);
  assert.deepEqual(split([L, L, L, L, L], 'tall'), [[0, 1], [2, 3, 4]]);
});

test('a lone photo of another shape shares the screen with its neighbour', () => {
  assert.deepEqual(split([L, P, L], 'wide'), [[0], [1, 2]]);
  assert.deepEqual(split([L, L, P], 'wide'), [[0], [1, 2]]);
  assert.deepEqual(split([P, L], 'tall'), [[0, 1]]);
  assert.deepEqual(split([P], 'wide'), [[0]]);
});

test('every photo appears once, a group never leaves one alone, and parts fill the frame', () => {
  for (let n = 1; n <= 12; n++)
    for (const [r, s] of [[P, 'wide'], [L, 'tall']] as const) {
      const frames = heroFrames(Array(n).fill(r), s);
      assert.deepEqual(frames.flat().map((p) => p.item).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
      if (n > 1) assert.ok(frames.every((f) => f.length > 1 && f.length <= 3), `${n} ${s}`);
      for (const f of frames) assert.ok(Math.abs(f.reduce((a, p) => a + p.part, 0) - 1) < 1e-9);
    }
});
