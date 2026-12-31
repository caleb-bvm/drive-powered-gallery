import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaveOut } from '../src/lib/left-out.ts';

const img = (id: string, size = 10) => ({ id, name: `${id}.jpg`, mime: 'image/jpeg', size, md5: null, takenAt: null });
const scan = () => ({
  folder: { id: 'f', name: 'Boda' },
  looseImages: [img('a'), img('b')],
  chapters: [
    { driveFolderId: 'c1', name: 'Ceremony', sort: 0, images: [img('c', 5)] },
    { driveFolderId: 'c2', name: 'Party', sort: 1, images: [img('d'), img('e')] },
  ],
  photoCount: 5,
  totalBytes: 45,
});

test('with nothing left out the folder is the same', () => {
  assert.deepEqual(leaveOut(scan(), []), { scan: scan(), out: [] });
});

test('photos left out go from loose photos and chapters, and an empty chapter goes too', () => {
  const r = leaveOut(scan(), ['a', 'c', 'e']);
  assert.deepEqual(r.scan.looseImages.map((i) => i.id), ['b']);
  assert.deepEqual(r.scan.chapters.map((c) => [c.name, c.images.map((i) => i.id)]), [['Party', ['d']]]);
  assert.equal(r.scan.photoCount, 2);
  assert.equal(r.scan.totalBytes, 20);
  assert.deepEqual(r.out.map((o) => o.name), ['a.jpg', 'c.jpg', 'e.jpg']);
});

test('one that is no longer in the folder is forgotten', () => {
  assert.deepEqual(leaveOut(scan(), ['gone', 'b']).out, [{ id: 'b', name: 'b.jpg' }]);
});
