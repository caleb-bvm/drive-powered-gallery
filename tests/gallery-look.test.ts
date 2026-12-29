import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanHeader, cleanIcon, HEADERS, ICONS, iconSvg, iconUrl, initialsOf } from '../src/lib/gallery-look.ts';

test('only known drawings and icons are kept', () => {
  assert.equal(cleanHeader('crown'), 'crown');
  assert.equal(cleanHeader('<b>'), 'orbit');
  assert.equal(cleanIcon('heart'), 'heart');
  for (const bad of ['nope', '', '=', '=<>', null, 3]) assert.equal(cleanIcon(bad), null);
  assert.equal(new Set(HEADERS.map((h) => h.id)).size, HEADERS.length);
  assert.equal(new Set(ICONS.map((i) => i.id)).size, ICONS.length);
});

test('initials', () => {
  assert.equal(cleanIcon('=v&gxx'), '=V&G');
  assert.equal(cleanIcon('=áñ'), '=AÑ');
  assert.equal(initialsOf('Valeria Guadalupe'), 'VG');
  assert.equal(initialsOf('Sofía & Andrés'), 'S&A');
  assert.equal(initialsOf('Ana y Óscar'), 'A&O');
  assert.equal(initialsOf('Yamileth'), 'Y');
  assert.equal(initialsOf(''), '');
});

test('an icon wears the colours it is given and leaves no placeholder', () => {
  for (const i of [...ICONS.map((x) => x.id), '=VG', '=Ñ']) {
    const s = iconSvg(i, '#a84a62', '#ffffff');
    assert.ok(s.includes('#a84a62') && s.includes('#ffffff'), i);
    assert.ok(!/#bg|currentColor|NaN|undefined/.test(s), i);
  }
  assert.equal(iconUrl('=S&A', null, 180), '/api/icon?i=%3DS%26A&c=c9180e&k=c9180e&s=180');
});
