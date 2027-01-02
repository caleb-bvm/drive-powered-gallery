import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHex, cleanPalette, contrast, inkOn, mix, ORIGINAL, paletteToStore, PRESETS, quiet, visibleOn, type Palette } from '../src/lib/palette.ts';

const readable = (c: Palette, name: string) => {
  for (const bg of [c.ground, c.paper, c.accent]) {
    const ink = inkOn(bg);
    assert.ok(contrast(ink, bg) >= 4.5, `${name}: words ${ink} on ${bg}`);
    for (const t of [0.1, 0.16, 0.3]) assert.ok(contrast(quiet(ink, bg, t), bg) >= 4.5, `${name}: quiet words on ${bg}`);
    for (const mark of [c.accent, c.second]) assert.ok(contrast(visibleOn(mark, bg), bg) >= 3, `${name}: ${mark} drawn on ${bg}`);
  }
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

test('the original colours are saved as none', () => {
  assert.equal(paletteToStore({ ...ORIGINAL }), null);
  assert.deepEqual(paletteToStore(PRESETS[1].colors), PRESETS[1].colors);
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});
