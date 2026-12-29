import assert from 'node:assert/strict';
import { test } from 'node:test';
import { limitFor } from '../src/components/site/stage/caps.ts';
import { iconUrl } from '../src/lib/gallery-look.ts';
import { metalOn, relief } from '../src/lib/icon-relief.ts';
import { contrast, luminance, PRESETS, themeVars } from '../src/lib/palette.ts';

test('what a scene may paint behind the words never makes them hard to read, with any palette', () => {
  const custom = ['#ff0000', '#00ff88', '#808080', '#ffffff', '#000000'].map((c, i, all) => ({ id: c, colors: { ground: c, paper: '#ffffff', accent: all[(i + 1) % 5], second: all[(i + 2) % 5] } }));
  for (const { id, colors } of [...PRESETS, ...custom]) {
    const ink = themeVars(colors)['--g-ink'];
    const [i, g] = [luminance(ink), luminance(colors.ground)];
    for (const min of [4.6, 3.2]) {
      // what a scene may turn the background into, at most
      const l = limitFor(ink, colors.ground, min);
      const read = (Math.max(i, l) + 0.05) / (Math.min(i, l) + 0.05);
      assert.ok(read >= Math.min(min, contrast(ink, colors.ground)) - 0.001, `${id} ${min} ${read}`);
      assert.ok(i > g ? l >= g : l <= g, `${id} never on the other side of the background`);
    }
  }
});

test('the icon in relief: its metal can be told from its colour, and corners are open only when asked', () => {
  for (const { id, colors } of PRESETS) assert.ok(contrast(metalOn(colors.accent, colors.second), colors.accent) >= 3, id);
  const n = 40;
  const mask = Float32Array.from({ length: n * n }, (_, i) => (Math.hypot((i % n) - 20, Math.floor(i / n) - 20) < 10 ? 1 : 0));
  const full = relief(mask, n, '#c9180e', '#c9180e');
  assert.ok(full.every((v, i) => i % 4 !== 3 || v === 255));
  assert.equal(relief(mask, n, '#c9180e', '#c9180e', 0.22)[3], 0);
  assert.equal(iconUrl('heart', PRESETS[0].colors, 192), '/api/icon?i=heart&c=c9180e&k=c9180e&s=192');
});
