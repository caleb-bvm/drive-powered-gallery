import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capFor, hotOf, share } from '../src/components/site/stage/caps.ts';
import { iconUrl } from '../src/lib/gallery-look.ts';
import { metalOn, relief } from '../src/lib/icon-relief.ts';
import { contrast, luminance, mix, PRESETS, themeVars } from '../src/lib/palette.ts';

test('the light behind the words never makes them hard to read, with any palette', () => {
  const custom = ['#ff0000', '#00ff88', '#808080', '#ffffff', '#000000'].map((c, i, all) => ({ id: c, colors: { ground: c, paper: '#ffffff', accent: all[(i + 1) % 5], second: all[(i + 2) % 5] } }));
  for (const { id, colors } of [...PRESETS, ...custom]) {
    const v = themeVars(colors);
    const lights = [v['--g-mark'], v['--g-star'], hotOf(v['--g-star'], luminance(colors.ground) > 0.4)];
    for (const [ink, min] of [[v['--g-ink'], 4.5], [v['--g-mute'], 4.5]] as const) {
      const part = share(capFor(ink, colors.ground, lights, min));
      for (const c of lights) {
        const twice = mix(mix(colors.ground, c, part), c, part);
        assert.ok(contrast(ink, twice) >= min - 0.12, `${id} ${ink} ${c} ${contrast(ink, twice)}`);
      }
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
