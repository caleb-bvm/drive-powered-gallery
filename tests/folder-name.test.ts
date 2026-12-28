import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_CATEGORIES as C } from '../src/lib/categories.ts';
import { isValidCodeFormat, isWeakCode, suggestCode } from '../src/lib/codes.ts';
import { readFolderName } from '../src/lib/folder-name.ts';

test('a folder of the library fills in names, date and category', () => {
  assert.deepEqual(readFolderName('2026-11-14 Ana y Diego, boda', C), { name: 'Ana y Diego', date: '2026-11-14', eventType: 'wedding' });
  assert.deepEqual(readFolderName('2026-11-02 Bautizo Mejía', C), { name: 'Bautizo Mejía', date: '2026-11-02', eventType: 'baptism' });
  assert.deepEqual(readFolderName('Boda civil Ruiz 14-02-2026', C), { name: 'Boda civil Ruiz', date: '2026-02-14', eventType: 'civil-wedding' });
  assert.deepEqual(readFolderName('XV Valeria', C), { name: 'XV Valeria', eventType: 'xv' });
});

test('a date can be written in other ways', () => {
  assert.deepEqual(readFolderName('2026_11_14_Ana y Diego', C), { name: 'Ana y Diego', date: '2026-11-14' });
});

test('what a folder does not say stays out', () => {
  assert.deepEqual(readFolderName('Sofía & Andrés', C), { name: 'Sofía & Andrés' });
  assert.deepEqual(readFolderName('2026-13-45', C).date, undefined);
  assert.deepEqual(readFolderName('Pérez, Ana', C), { name: 'Pérez, Ana' });
});

test('suggested codes are valid, start like the name and are not easy', () => {
  for (const name of ['Sofía & Andrés', 'Ñ', '', '15 años']) {
    for (let i = 0; i < 200; i++) {
      const c = suggestCode(name);
      assert.ok(isValidCodeFormat(c), c);
      assert.ok(!isWeakCode(c), c);
    }
  }
  assert.match(suggestCode('Sofía'), /^SO/);
});
