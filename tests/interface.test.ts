import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUi, CONTRASTS, CONTRAST_NAMES, DEFAULT_LOOK, lookOf, MODE_NAMES, MODES, PALETTES, presetOf, STYLE_NAMES, STYLES, type SiteUi } from '../src/lib/interface.ts';
import { siteChanges } from '../src/lib/site-changes.ts';
import { DEFAULT_CONTENT } from '../src/lib/content-types.ts';

const odd = (v: unknown) => v as SiteUi;

test('a look has nothing left out, and nothing unknown', () => {
  assert.deepEqual(lookOf(undefined), DEFAULT_LOOK);
  assert.deepEqual(lookOf(odd(null)), DEFAULT_LOOK);
  assert.deepEqual(lookOf({ color: '#ABCDEF', style: 'vibrant', mode: 'dark', contrast: 'high' }), { color: '#abcdef', style: 'vibrant', mode: 'dark', contrast: 'high' });
  for (const color of ['red', '#abc', '#12345g', '#1234567', '#123456;}body{display:none', '#123456\n', 7, {}, ['#123456']]) assert.equal(lookOf(odd({ color })).color, DEFAULT_LOOK.color, String(color));
  assert.deepEqual(lookOf(odd({ style: 'toString', mode: 'night', contrast: 1 })), DEFAULT_LOOK);
});

test('only what is known is saved', () => {
  for (const v of [undefined, null, 'x', 3, [], {}]) assert.deepEqual(cleanUi(v), {});
  assert.deepEqual(cleanUi({ expressive: 'true', color: 'url(x)', style: '__proto__', extra: 1 }), {});
  assert.deepEqual(cleanUi({ contrast: 'high', color: '#FF0000', expressive: true, extra: 1 }), { expressive: true, color: '#ff0000', contrast: 'high' });
  // what is the default, and the order of the keys in the database, are not changes
  assert.equal(JSON.stringify(cleanUi({ ...DEFAULT_LOOK, expressive: false })), '{}');
  assert.equal(JSON.stringify(cleanUi({ style: 'vibrant', expressive: true, color: '#111111' })), JSON.stringify(cleanUi({ color: '#111111', style: 'vibrant', expressive: true })));
});

test('turning it off keeps its colours', () => {
  const on = cleanUi({ expressive: true, color: '#0b6bcb', mode: 'dark' });
  const off = cleanUi({ ...on, expressive: false });
  assert.deepEqual(off, { color: '#0b6bcb', mode: 'dark' });
  assert.deepEqual(cleanUi({ ...off, expressive: true }), on);
});

test('every palette is a look of its own, and every choice has a name', () => {
  assert.equal(new Set(PALETTES.map((p) => p.id)).size, PALETTES.length);
  for (const p of PALETTES) {
    assert.deepEqual(lookOf(p), { ...DEFAULT_LOOK, color: p.color, style: p.style });
    assert.equal(presetOf(p)?.id, p.id);
  }
  assert.equal(presetOf({ color: PALETTES[0].color, style: 'rainbow' }), null);
  assert.equal(new Set(STYLES.map((s) => STYLE_NAMES[s].name)).size, STYLES.length);
  assert.ok(MODES.every((m) => MODE_NAMES[m]) && CONTRASTS.every((c) => CONTRAST_NAMES[c]));
});

test('changes of the look are told before publishing', () => {
  const say = (was: SiteUi | undefined, now: SiteUi | undefined) =>
    siteChanges({ ...DEFAULT_CONTENT, ui: was }, { ...DEFAULT_CONTENT, ui: now }).map((c) => `${c.tab}: ${c.text}`);
  assert.deepEqual(say(undefined, {}), []);
  assert.deepEqual(say(undefined, { ...DEFAULT_LOOK, expressive: false }), []);
  assert.deepEqual(say({}, { expressive: true }), ['look: Material 3 Expressive on']);
  assert.deepEqual(say({ expressive: true, color: '#0b6bcb' }, { color: '#0b6bcb' }), ['look: Material 3 Expressive off']);
  assert.deepEqual(say({ expressive: true }, { expressive: true, color: '#4b57d8', style: 'vibrant' }), ['look: Colours: Iris']);
  assert.deepEqual(say({ expressive: true }, { expressive: true, color: '#123456', style: 'neutral' }), ['look: Colour: #123456', 'look: Style: Quiet']);
  assert.deepEqual(say({ expressive: true }, { expressive: true, mode: 'dark', contrast: 'high' }), ['look: Light or dark: Dark', 'look: Contrast: High']);
});
