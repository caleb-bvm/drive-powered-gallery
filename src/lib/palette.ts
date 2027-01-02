/**
 * The colours of a client's gallery. A palette is four colours; lib/m3-scheme.ts
 * works out from them every other tone of its page, and the emails take theirs
 * here, so whatever is chosen can be read. An album without a palette has the
 * original one: black, white and red.
 */

export interface Palette {
  /** The background: the opening, the bars, the footer, an open photo and the show. */
  ground: string;
  /** What the photos lie on, and the slip of the downloads. */
  paper: string;
  /** The main colour: buttons, titles on paper, the ring, the chapter cards of the show. */
  accent: string;
  /** The small lights of its animation and the favourite hearts. */
  second: string;
}

export const PALETTE_KEYS = ['ground', 'paper', 'accent', 'second'] as const;

export interface NamedPalette {
  id: string;
  name: string;
  colors: Palette;
}

/** The site's own colours. Stored as "no palette". */
export const ORIGINAL: Palette = { ground: '#0c0b0b', paper: '#ebeae6', accent: '#c9180e', second: '#c9180e' };

const p = (id: string, name: string, ground: string, paper: string, accent: string, second: string): NamedPalette => ({ id, name, colors: { ground, paper, accent, second } });

export const PRESETS: NamedPalette[] = [
  p('original', 'Original', ORIGINAL.ground, ORIGINAL.paper, ORIGINAL.accent, ORIGINAL.second),
  // light backgrounds
  p('blush', 'Blush and rose', '#f6dcdf', '#fffaf8', '#a84a62', '#c08a2e'),
  p('lilac', 'Lilac', '#e4daf2', '#fbf9fe', '#6a489e', '#b8488f'),
  p('sky', 'Sky blue', '#d6e6f2', '#fafcfe', '#2f6595', '#b07f22'),
  p('peach', 'Peach', '#fbdccb', '#fffaf6', '#b8452a', '#b5761a'),
  p('sage', 'Sage', '#dbe4d5', '#fafbf6', '#4b6644', '#a5673f'),
  p('champagne', 'Champagne', '#efe3cf', '#fdfaf3', '#80602c', '#a86f4f'),
  p('ivory', 'Ivory and ink', '#f3efe7', '#ffffff', '#26221e', '#8f7445'),
  // dark backgrounds
  p('rosegold', 'Rose gold', '#321a21', '#fbf0ed', '#b0596a', '#ecc2a4'),
  p('burgundy', 'Burgundy and gold', '#2d0c15', '#f8f0e8', '#92213f', '#dcb676'),
  p('plum', 'Plum and pink', '#26142f', '#f8f1f8', '#a03c85', '#f0a9cf'),
  p('midnight', 'Midnight and gold', '#0f1b34', '#f4f2ea', '#8f6a1f', '#e8c97a'),
  p('emerald', 'Emerald and gold', '#0b2a22', '#f4f2e7', '#1d7355', '#dfba66'),
  p('ocean', 'Ocean and coral', '#0a2e36', '#f1f7f5', '#0d757d', '#f7a28e'),
  p('gold', 'Black and gold', '#100e0a', '#f6f1e5', '#8d671c', '#e6c36f'),
  p('christmas', 'Christmas', '#0c2a1f', '#f7f3ea', '#b3241c', '#e9cf8f'),
];

/* ---- reading a colour --------------------------------------------------- */

/** "#ABC", "abc" or "#aabbcc" as "#aabbcc"; null when it is not a colour. */
export function cleanHex(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return null;
  const h = m[1].toLowerCase();
  return `#${h.length === 3 ? [...h].map((c) => c + c).join('') : h}`;
}

/** A palette from outside (a form, the database). Null when any colour is missing or wrong. */
export function cleanPalette(v: unknown): Palette | null {
  if (!v || typeof v !== 'object') return null;
  const out = {} as Palette;
  for (const k of PALETTE_KEYS) {
    const c = cleanHex((v as Record<string, unknown>)[k]);
    if (!c) return null;
    out[k] = c;
  }
  return out;
}

export const samePalette = (a: Palette, b: Palette) => PALETTE_KEYS.every((k) => a[k] === b[k]);

/** What to call these colours: a preset, one Michael saved, or his own mix. */
export const paletteName = (v: Palette, saved: NamedPalette[]) => [...PRESETS, ...saved].find((x) => samePalette(x.colors, v))?.name ?? 'Custom colours';

/** What is stored on the album: nothing for the original colours. */
export const paletteToStore = (v: Palette): Palette | null => (samePalette(v, ORIGINAL) ? null : v);

/* ---- contrast (WCAG) ---------------------------------------------------- */

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const hex = (c: number[]) => `#${c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('')}`;

/** b over a, from 0 (all a) to 1 (all b). */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * t));
}

export function luminance(h: string): number {
  const [r, g, b] = rgb(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Words need this much, and drawings and large titles the lower one. */
const TEXT = 4.5;
const MARK = 3;

/** The words on a colour: almost black or almost white with a breath of that colour, or the pure one where that isn't enough. */
export function inkOn(bg: string): string {
  const pure = contrast(bg, '#ffffff') >= contrast(bg, '#000000') ? '#ffffff' : '#000000';
  const soft = mix(pure, bg, pure === '#ffffff' ? 0.06 : 0.1);
  return contrast(soft, bg) >= 7 ? soft : pure;
}

/** The colour itself where it can be seen on bg; if not, the nearest tone of it that can. */
export function visibleOn(color: string, bg: string, min = MARK): string {
  if (contrast(color, bg) >= min) return color;
  const to = contrast(bg, '#ffffff') >= contrast(bg, '#000000') ? '#ffffff' : '#000000';
  for (let t = 0.04; t < 1; t += 0.04) {
    const c = mix(color, to, t);
    if (contrast(c, bg) >= min) return c;
  }
  return to;
}

/** Ink let down towards bg, as far as `t`, while it can still be read. */
export function quiet(ink: string, bg: string, t: number, min = TEXT): string {
  for (; t > 0; t -= 0.03) {
    const c = mix(ink, bg, t);
    if (contrast(c, bg) >= min) return c;
  }
  return ink;
}

/** Colours that will not appear exactly as chosen, because they would be lost on what is behind them. */
export function adjusted({ ground, paper, accent, second }: Palette): string[] {
  const out: string[] = [];
  if (visibleOn(accent, ground) !== accent) out.push('The main colour gets a stronger tone in the drawing of the header, to be seen on the background.');
  if (visibleOn(accent, paper) !== accent) out.push('The main colour gets a stronger tone in the titles, to be read on the paper.');
  if (visibleOn(second, ground) !== second) out.push('The second colour gets a stronger tone in the small lights and hearts, to be seen on the background.');
  return out;
}
