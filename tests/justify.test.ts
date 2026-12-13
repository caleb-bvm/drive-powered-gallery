import { test } from 'node:test';
import assert from 'node:assert/strict';
import { justify } from '../src/lib/justify.ts';

const land = { w: 3000, h: 2000 };
const port = { w: 2000, h: 3000 };

test('full rows fill the width exactly, in order', () => {
  const items = [land, port, land, port, land, land, port, land];
  const boxes = justify(items, 1200, 260, 12);
  assert.equal(boxes.length, items.length);
  let i = 0;
  while (i < boxes.length) {
    const h = boxes[i].h;
    let j = i;
    let w = 0;
    while (j < boxes.length && boxes[j].h === h) w += boxes[j++].w;
    const n = j - i;
    if (j < boxes.length) assert.equal(w + 12 * (n - 1), 1200, `row from ${i} fills the width`);
    else assert.ok(w + 12 * (n - 1) <= 1200, 'the last row never overflows');
    i = j;
  }
});

test('rows stay near the target height', () => {
  const items = Array.from({ length: 40 }, (_, i) => (i % 3 ? land : port));
  for (const b of justify(items, 1200, 260, 12).slice(0, 30)) assert.ok(b.h > 180 && b.h < 360, `row height ${b.h}`);
});

test('the last row is not stretched', () => {
  const boxes = justify([land, land, land, land, port], 1200, 260, 12);
  assert.equal(boxes[boxes.length - 1].h, 260);
});

test('phones get two landscapes per row', () => {
  const boxes = justify([land, land, land, land], 358, 170, 6);
  assert.equal(boxes[0].h, boxes[1].h);
  assert.equal(boxes[0].w + boxes[1].w + 6, 358);
});

test('no width, no layout', () => {
  assert.deepEqual(justify([land], 0, 260, 12), []);
});
