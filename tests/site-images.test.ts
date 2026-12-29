import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanFocus, mediaUrl, pickWidth } from '../src/lib/site-images.ts';

test('requests round up to a stored width', () => {
  assert.equal(pickWidth(100), 640);
  assert.equal(pickWidth(1080), 1280);
  assert.equal(pickWidth(1920), 1920);
  assert.equal(pickWidth(3840), 3200);
});

test('media URLs point at the chosen width', () => {
  assert.equal(mediaUrl('/api/media/abc123def/lg', 1200), '/api/media/abc123def/1280');
  assert.equal(mediaUrl('/api/media/abc123def/960', 2000), '/api/media/abc123def/2560');
});

test('a focus point from outside is kept inside the photo, and anything else is none', () => {
  assert.deepEqual(cleanFocus({ x: 40.4, y: 130 }), { x: 40, y: 100 });
  for (const bad of [null, undefined, {}, { x: 10 }, { x: '10', y: 20 }, { x: NaN, y: 1 }]) assert.equal(cleanFocus(bad), null);
});
