import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHex, cleanPalette, contrast, mix, ORIGINAL, paletteToStore, PRESETS, themeCss, themeVars, type Palette } from '../src/lib/palette.ts';

const readable = (c: Palette, name: string) => {
  const v = themeVars(c);
  const ok = (ink: string, bg: string, min: number, what: string) =>
    assert.ok(contrast(v[ink], v[bg]) >= min, `${name}: ${what} ${v[ink]} on ${v[bg]} is ${contrast(v[ink], v[bg]).toFixed(2)}`);
  ok('--g-ink', '--black', 4.5, 'words on the background');
  ok('--g-soft', '--black', 4.5, 'soft words on the background');
  ok('--g-mute', '--black', 4.5, 'quiet words on the background');
  ok('--g-ink', '--g-panel2', 4.5, 'words on a plate');
  ok('--g-edge', '--black', 3, 'edges on the background');
  ok('--g-mark', '--black', 3, 'the ring');
  ok('--g-star', '--black', 3, 'the stars');
  ok('--g-deepink', '--g-deep', 4.5, 'words of the opening');
  ok('--p-ink', '--bone', 4.5, 'words on paper');
  ok('--p-mute', '--bone', 4.5, 'quiet words on paper');
  ok('--p-edge', '--bone', 3, 'edges on paper');
  ok('--p-title', '--bone', 3, 'titles on paper');
  ok('--a-ink', '--red', 4.5, 'words on the main colour');
  ok('--a-soft', '--red', 4.5, 'soft words on the main colour');
  ok('--a-ink', '--red-hover', 4.5, 'words on a pressed button');
  ok('--a-ink', '--a-star', 4.5, 'the chapter over its star');
};

test('every preset can be read', () => {
  assert.equal(new Set(PRESETS.map((x) => x.id)).size, PRESETS.length);
  for (const x of PRESETS) {
    assert.deepEqual(cleanPalette(x.colors), x.colors);
    readable(x.colors, x.name);
  }
});

test('any four colours can be read', () => {
  const steps = ['00', '55', '80', 'aa', 'ff'];
  const all = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  let n = 7;
  const any = () => all[(n = (n * 48271) % 2147483647) % all.length];
  for (let i = 0; i < 4000; i++) {
    const c = { ground: any(), paper: any(), accent: any(), second: any() };
    readable(c, JSON.stringify(c));
  }
  for (const c of all) readable({ ground: c, paper: c, accent: c, second: c }, `all ${c}`);
});

test('takes a colour however it is written, and nothing else', () => {
  assert.equal(cleanHex(' F0A '), '#ff00aa');
  assert.equal(cleanHex('#C9180E'), '#c9180e');
  for (const bad of ['', 'red', '#12345', '#0c0b0b;}', null, 5]) assert.equal(cleanHex(bad), null);
  assert.equal(cleanPalette({ ground: '#000', paper: '#fff', accent: '#f00' }), null);
  assert.equal(cleanPalette({ ...ORIGINAL, accent: 'red}body{display:none' }), null);
});

test('the original colours leave the page as it is', () => {
  assert.equal(paletteToStore({ ...ORIGINAL }), null);
  assert.equal(themeCss(null), '');
  assert.equal(themeCss({ ...ORIGINAL }), '');
  assert.match(themeCss(PRESETS[1].colors), /^:root:root\{--black:#f6dcdf;/);
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});
