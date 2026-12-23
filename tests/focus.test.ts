import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { detailCentre, facesCentre, findFocus } from '../src/lib/focus.ts';
import { focusPosition } from '../src/lib/site-images.ts';

test('the focus falls between the faces of a real photo', async () => {
  const f = await findFocus(fs.readFileSync('public/photos/eventos/2.jpg'));
  assert.ok(f.x > 35 && f.x < 62 && f.y > 18 && f.y < 38, JSON.stringify(f));
});

test('small faces in the background do not pull the focus', () => {
  const at = facesCentre([
    { x: 0.2, y: 0.3, w: 0.2, h: 0.2, score: 0.9 },
    { x: 0.9, y: 0.1, w: 0.05, h: 0.05, score: 0.9 },
  ])!;
  assert.ok(Math.abs(at.x - 0.2) < 1e-9 && Math.abs(at.y - 0.3) < 1e-9);
  assert.equal(facesCentre([]), null);
});

test('without faces, the focus follows the detail; a plain photo is centred', () => {
  const w = 60;
  const h = 40;
  const rgb = new Uint8Array(w * h * 3).fill(40);
  for (let y = 25; y < 35; y++) for (let x = 40; x < 50; x++) rgb.fill((x + y) % 2 ? 255 : 0, (y * w + x) * 3, (y * w + x) * 3 + 3);
  const at = detailCentre(rgb, w, h);
  assert.ok(at.x > 0.6 && at.y > 0.6, JSON.stringify(at));
  assert.deepEqual(detailCentre(new Uint8Array(w * h * 3), w, h), { x: 0.5, y: 0.5 });
});

test('a file that is not a photo is centred instead of failing', async () => {
  assert.deepEqual(await findFocus(Buffer.from('nope')), { x: 50, y: 50 });
});

test('CSS position: the focus point, else the top for upright photos', () => {
  assert.equal(focusPosition({ w: 3, h: 2, focus: { x: 81.4, y: 120 } }), '81% 100%');
  assert.equal(focusPosition({ w: 2, h: 3 }), '50% 30%');
  assert.equal(focusPosition({ w: 3, h: 2 }), '50% 50%');
});
