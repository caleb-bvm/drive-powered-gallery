import './app-imports.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, ORIGINAL, PRESETS } from '../src/lib/palette.ts';
import { CONTRASTS, PALETTES, STYLES } from '../src/lib/interface.ts';

const { galleryRoles, gallerySchemeCss, rolesOf, siteSchemeCss, themeColors, tonesOf } = await import('../src/lib/m3-scheme.ts');
const { bestColours, gather } = await import('../src/lib/photo-colours.ts');
type Roles = ReturnType<typeof galleryRoles>['roles'];

/** Every role that is written on, with the colour of its words. */
const PAIRS = (r: Roles) => {
  const names = Object.keys(r) as (keyof Roles)[];
  const surfaces = names.filter((k) => k.startsWith('surface'));
  return [
    ...names.filter((k) => k.startsWith('on-') && !k.startsWith('on-surface')).map((k) => [k, k.slice(3) as keyof Roles] as const),
    ...surfaces.flatMap((s) => [['on-surface', s] as const, ['on-surface-variant', s] as const]),
    ['inverse-on-surface', 'inverse-surface'] as const,
  ];
};

function readable(r: Roles, what: string) {
  for (const [k, v] of Object.entries(r)) assert.match(v, /^#[0-9a-f]{6}$/i, `${what}: ${k}`);
  for (const [words, under] of PAIRS(r)) {
    const c = contrast(r[words], r[under]);
    assert.ok(c >= 4.5, `${what}: ${words} on ${under} is ${c.toFixed(2)}`);
  }
}

test('words can be read with every palette, style, light and contrast', () => {
  // the hardest colours to grow a palette from, besides the ones offered
  for (const color of [...PALETTES.map((p) => p.color), '#ffffff', '#000000', '#ffff00', '#00ff00', '#0000ff'])
    for (const style of STYLES) for (const level of CONTRASTS) for (const dark of [false, true]) readable(rolesOf({ color, style, contrast: level }, dark), `${color} ${style} ${level} ${dark ? 'dark' : 'light'}`);
});

test('the services have colours of one family in every palette: all can be read, all differ and none stands out', () => {
  for (const color of [...PALETTES.map((p) => p.color), '#ffffff', '#000000', '#ffff00', '#00ff00', '#0000ff'])
    for (const style of STYLES)
      for (const level of CONTRASTS)
        for (const dark of [false, true]) {
          const what = `${color} ${style} ${level} ${dark ? 'dark' : 'light'}`;
          const tones = tonesOf({ color, style, contrast: level }, dark);
          assert.equal(new Set(tones.map((t) => t.tone)).size, 4, what);
          for (const t of tones) {
            assert.ok(contrast(t['on-tone'], t.tone) >= 4.5, `${what}: words ${contrast(t['on-tone'], t.tone).toFixed(2)}`);
            assert.ok(contrast(t['on-strong'], t.strong) >= 4.5, `${what}: button ${contrast(t['on-strong'], t.strong).toFixed(2)}`);
            assert.ok(contrast(t.strong, t.tone) >= 3, `${what}: button on its card ${contrast(t.strong, t.tone).toFixed(2)}`);
          }
          // as light as each other, save the steps of a palette of greys
          const light = tones.map((t) => contrast(t.tone, '#000000'));
          assert.ok(Math.max(...light) / Math.min(...light) < 2.4, `${what}: one is much lighter`);
        }
});

test('words can be read in every gallery, in its own colours', () => {
  readable(galleryRoles(null).roles, 'no palette');
  for (const p of PRESETS) {
    const { roles } = galleryRoles(p.colors);
    readable(roles, p.name);
    assert.equal(roles.surface, p.colors.ground, `${p.name} keeps its background`);
  }
  // whatever four colours he picks
  for (const ground of ['#ffffff', '#777777', '#ff0000', '#00ffcc', '#000000'])
    for (const paper of ['#ffffff', '#888888', '#101010']) for (const accent of ['#ffff00', '#7a7a7a', '#0000ff']) readable(galleryRoles({ ground, paper, accent, second: accent }).roles, [ground, paper, accent].join());
  assert.equal(galleryRoles(null).roles.surface, ORIGINAL.ground);
});

test('some roles are the same as in the whole scheme', () => {
  const look = { color: '#0b6bcb', style: 'vibrant' } as const;
  const all = rolesOf(look, true);
  assert.deepEqual(rolesOf(look, true, ['primary', 'surface']), { primary: all.primary, surface: all.surface });
});

test('the page gets light, dark or both', () => {
  assert.match(siteSchemeCss(undefined), /^:root\{color-scheme:light;.*@media \(prefers-color-scheme:dark\)\{:root\{color-scheme:dark;/);
  assert.match(siteSchemeCss({ mode: 'dark' }), /^:root\{color-scheme:dark;[^@]*$/);
  assert.match(siteSchemeCss({ mode: 'light' }), /^:root\{color-scheme:light;[^@]*$/);
  assert.equal(themeColors({ mode: 'auto' }).length, 2);
  assert.equal(themeColors({ mode: 'dark' }).length, 1);
  // nothing that was not checked can reach the style of the page
  const bad = '#123456}</style><script>';
  assert.doesNotMatch(siteSchemeCss({ color: bad }), /</);
  assert.doesNotMatch(gallerySchemeCss(null), /</);
});

/* ---- colours out of photos ---- */

const photo = (...parts: [number, number, number, number][]) => gather(Uint8Array.from(parts.flatMap(([n, r, g, b]) => Array.from({ length: n }, () => [r, g, b]).flat())));

test('a photo gives the colours that stand out in it', () => {
  const found = bestColours([
    { src: 'sea', colours: photo([700, 20, 90, 190], [300, 128, 128, 128]) },
    { src: 'leaf', colours: photo([400, 40, 150, 60], [600, 10, 10, 10]) },
  ]);
  assert.deepEqual(new Set(found.map((x) => x.src)), new Set(['sea', 'leaf']));
  for (const { color } of found) assert.match(color, /^#[0-9a-f]{6}$/);
});

test('a black and white photo gives none, and neither does nothing', () => {
  assert.deepEqual(bestColours([{ src: 'grey', colours: photo([500, 20, 20, 20], [500, 200, 200, 200]) }]), []);
  assert.deepEqual(bestColours([]), []);
});
