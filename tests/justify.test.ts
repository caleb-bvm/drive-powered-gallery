import { test } from 'node:test';
import assert from 'node:assert/strict';
import { justify } from '../src/lib/justify.ts';

const land = { w: 3000, h: 2000 };
const port = { w: 2000, h: 3000 };

/** Rows by width: a row ends when its photos and gaps add up to the page. */
function rowsOf(boxes: { w: number; h: number }[], width: number, gap: number) {
  const rows: { w: number; h: number }[][] = [];
  let row: { w: number; h: number }[] = [];
  let used = 0;
  for (const b of boxes) {
    row.push(b);
    used += b.w + (row.length > 1 ? gap : 0);
    assert.ok(used <= width, 'a row never overflows');
    if (used === width) {
      rows.push(row);
      row = [];
      used = 0;
    }
  }
  assert.equal(row.length, 0, 'no row is left short');
  return rows;
}

test('every row fills the width exactly, the last one too', () => {
  const mix = [land, port, land, port, land, land, port, land, port];
  for (let n = 1; n <= mix.length; n++)
    for (const [width, target, gap] of [[1200, 260, 12], [358, 170, 6]]) {
      const boxes = justify(mix.slice(0, n), width, target, gap);
      assert.equal(boxes.length, n);
      for (const row of rowsOf(boxes, width, gap)) assert.ok(row.every((b) => b.h === row[0].h), 'one height per row');
    }
});

test('rows stay near the target height', () => {
  const items = Array.from({ length: 40 }, (_, i) => (i % 3 ? land : port));
  for (const b of justify(items, 1200, 260, 12)) assert.ok(b.h > 180 && b.h < 360, `row height ${b.h}`);
});

test('one photo alone fills the width without becoming giant', () => {
  assert.deepEqual(justify([port], 1200, 260, 12), [{ w: 1200, h: 624 }]);
});

test('phones get two landscapes per row', () => {
  const boxes = justify([land, land, land, land], 358, 170, 6);
  assert.equal(boxes[0].h, boxes[1].h);
  assert.equal(boxes[0].w + boxes[1].w + 6, 358);
});

test('no width, no layout', () => {
  assert.deepEqual(justify([land], 0, 260, 12), []);
});
