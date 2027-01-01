/*
 * The site has two complete interfaces over the same content, addresses and
 * features: the original one (src/app/[locale]) and one made with Material 3
 * Expressive (src/app/expressive). Studio > Site > Look turns one or the other
 * on for every visitor, and gives the second one its colours.
 *
 * Nothing saved means the original one.
 */

/** How a colour becomes a palette: the scheme variants of Material 3. */
export const STYLES = ['tonalSpot', 'vibrant', 'expressive', 'fidelity', 'rainbow', 'fruitSalad', 'neutral', 'monochrome'] as const;
export type StyleId = (typeof STYLES)[number];

/** Light, dark, or whichever the visitor's device uses. */
export const MODES = ['auto', 'light', 'dark'] as const;
export type ModeId = (typeof MODES)[number];

export const CONTRASTS = ['standard', 'medium', 'high'] as const;
export type ContrastId = (typeof CONTRASTS)[number];

/** The styles in plain words, and what each one does to the colour. */
export const STYLE_NAMES: Record<StyleId, { name: string; does: string }> = {
  tonalSpot: { name: 'Calm', does: 'Soft tones of the colour' },
  vibrant: { name: 'Vivid', does: 'The colour at full strength' },
  expressive: { name: 'Playful', does: 'Moves to colours you don’t expect' },
  fidelity: { name: 'Faithful', does: 'As close as it gets to the colour' },
  rainbow: { name: 'Clean', does: 'The colour over plain greys' },
  fruitSalad: { name: 'Two colours', does: 'The one beside it, and the colour' },
  neutral: { name: 'Quiet', does: 'Almost grey, with a hint of it' },
  monochrome: { name: 'Black and white', does: 'No colour at all' },
};
export const MODE_NAMES: Record<ModeId, string> = { auto: 'By device', light: 'Light', dark: 'Dark' };
export const CONTRAST_NAMES: Record<ContrastId, string> = { standard: 'Standard', medium: 'Medium', high: 'High' };

export interface SiteUi {
  /** The Material 3 Expressive interface is on. */
  expressive?: boolean;
  /** The colour the palette grows from, as #rrggbb. */
  color?: string;
  style?: StyleId;
  mode?: ModeId;
  contrast?: ContrastId;
}

/** The colours of the interface, with nothing left out. */
export interface Look {
  color: string;
  style: StyleId;
  mode: ModeId;
  contrast: ContrastId;
}

export interface PalettePreset {
  id: string;
  name: string;
  color: string;
  style: StyleId;
}

export const PALETTES: PalettePreset[] = [
  { id: 'violet', name: 'Violet', color: '#6750a4', style: 'tonalSpot' },
  { id: 'iris', name: 'Iris', color: '#4b57d8', style: 'vibrant' },
  { id: 'ocean', name: 'Ocean', color: '#0b6bcb', style: 'tonalSpot' },
  { id: 'lagoon', name: 'Lagoon', color: '#00838f', style: 'vibrant' },
  { id: 'forest', name: 'Forest', color: '#2e7d4f', style: 'tonalSpot' },
  { id: 'lime', name: 'Lime', color: '#7cb518', style: 'vibrant' },
  { id: 'sunflower', name: 'Sunflower', color: '#f2a900', style: 'fidelity' },
  { id: 'clay', name: 'Clay', color: '#b5532a', style: 'tonalSpot' },
  { id: 'coral', name: 'Coral', color: '#ff5a45', style: 'vibrant' },
  { id: 'rose', name: 'Rose', color: '#c2185b', style: 'tonalSpot' },
  { id: 'orchid', name: 'Orchid', color: '#a23bb5', style: 'expressive' },
  { id: 'graphite', name: 'Graphite', color: '#5f6368', style: 'neutral' },
];

export const DEFAULT_LOOK: Look = { color: PALETTES[0].color, style: PALETTES[0].style, mode: 'auto', contrast: 'standard' };

const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
const one = <T extends string>(list: readonly T[], v: unknown): T | null => (list.includes(v as T) ? (v as T) : null);

/** What was chosen, with the default in place of anything missing or wrong. */
export function lookOf(ui: SiteUi | undefined): Look {
  return {
    color: hex(ui?.color) ?? DEFAULT_LOOK.color,
    style: one(STYLES, ui?.style) ?? DEFAULT_LOOK.style,
    mode: one(MODES, ui?.mode) ?? DEFAULT_LOOK.mode,
    contrast: one(CONTRASTS, ui?.contrast) ?? DEFAULT_LOOK.contrast,
  };
}

/**
 * What is worth saving of something that came from outside: known values only,
 * always in the same order, without what is already the default.
 */
export function cleanUi(v: unknown): SiteUi {
  const ui = (v && typeof v === 'object' ? v : {}) as SiteUi;
  const look = lookOf(ui);
  const out: SiteUi = {};
  if (ui.expressive === true) out.expressive = true;
  if (look.color !== DEFAULT_LOOK.color) out.color = look.color;
  if (look.style !== DEFAULT_LOOK.style) out.style = look.style;
  if (look.mode !== DEFAULT_LOOK.mode) out.mode = look.mode;
  if (look.contrast !== DEFAULT_LOOK.contrast) out.contrast = look.contrast;
  return out;
}

/** The preset a look is, if it is one. */
export const presetOf = (look: Pick<Look, 'color' | 'style'>) => PALETTES.find((p) => p.color === look.color && p.style === look.style) ?? null;
