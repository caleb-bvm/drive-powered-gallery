/*
 * The colour roles of the Material 3 Expressive interface, worked out by
 * Google's own library from one colour (the 2025 spec, the one of Expressive).
 * A client's gallery gets its roles from the four colours chosen for the album
 * instead: its background, its paper and its two colours stay as they were
 * picked, and the tones between them are worked out in the same colour space.
 */
import { argbFromHex, DynamicScheme, Hct, hexFromArgb, MaterialDynamicColors, TonalPalette, Variant, type DynamicColor } from '@material/material-color-utilities';
import { lookOf, type ContrastId, type Look, type SiteUi, type StyleId } from './interface.ts';
import { contrast, inkOn, mix, ORIGINAL, quiet, visibleOn, type Palette } from './palette.ts';

const VARIANT: Record<StyleId, Variant> = {
  tonalSpot: Variant.TONAL_SPOT,
  vibrant: Variant.VIBRANT,
  expressive: Variant.EXPRESSIVE,
  fidelity: Variant.FIDELITY,
  rainbow: Variant.RAINBOW,
  fruitSalad: Variant.FRUIT_SALAD,
  neutral: Variant.NEUTRAL,
  monochrome: Variant.MONOCHROME,
};
const CONTRAST: Record<ContrastId, number> = { standard: 0, medium: 0.5, high: 1 };

const c = new MaterialDynamicColors();
const ROLES = {
  primary: () => c.primary(),
  'on-primary': () => c.onPrimary(),
  'primary-container': () => c.primaryContainer(),
  'on-primary-container': () => c.onPrimaryContainer(),
  'inverse-primary': () => c.inversePrimary(),
  secondary: () => c.secondary(),
  'on-secondary': () => c.onSecondary(),
  'secondary-container': () => c.secondaryContainer(),
  'on-secondary-container': () => c.onSecondaryContainer(),
  tertiary: () => c.tertiary(),
  'on-tertiary': () => c.onTertiary(),
  'tertiary-container': () => c.tertiaryContainer(),
  'on-tertiary-container': () => c.onTertiaryContainer(),
  error: () => c.error(),
  'on-error': () => c.onError(),
  'error-container': () => c.errorContainer(),
  'on-error-container': () => c.onErrorContainer(),
  surface: () => c.surface(),
  'surface-dim': () => c.surfaceDim(),
  'surface-bright': () => c.surfaceBright(),
  'surface-container-lowest': () => c.surfaceContainerLowest(),
  'surface-container-low': () => c.surfaceContainerLow(),
  'surface-container': () => c.surfaceContainer(),
  'surface-container-high': () => c.surfaceContainerHigh(),
  'surface-container-highest': () => c.surfaceContainerHighest(),
  'on-surface': () => c.onSurface(),
  'on-surface-variant': () => c.onSurfaceVariant(),
  outline: () => c.outline(),
  'outline-variant': () => c.outlineVariant(),
  'inverse-surface': () => c.inverseSurface(),
  'inverse-on-surface': () => c.inverseOnSurface(),
} satisfies Record<string, () => DynamicColor>;

export type Role = keyof typeof ROLES;
export type Roles = Record<Role, string>;

const read = (s: DynamicScheme): Roles => Object.fromEntries(Object.entries(ROLES).map(([k, role]) => [k, hexFromArgb(role().getArgb(s))])) as Roles;

export function rolesOf(look: Pick<Look, 'color' | 'style'> & { contrast?: ContrastId }, dark: boolean): Roles {
  return read(
    new DynamicScheme({
      sourceColorHct: Hct.fromInt(argbFromHex(look.color)),
      variant: VARIANT[look.style],
      contrastLevel: CONTRAST[look.contrast ?? 'standard'],
      isDark: dark,
      specVersion: '2025',
    }),
  );
}

const isDark = (hex: string) => Hct.fromInt(argbFromHex(hex)).tone < 50;

/** The roles of a client's gallery. Without a palette of its own it has the site's original black, white and red. */
export function galleryRoles(palette: Palette | null): { roles: Roles; dark: boolean } {
  const { ground, paper, accent, second } = palette ?? ORIGINAL;
  const dark = isDark(ground);
  const g = Hct.fromInt(argbFromHex(ground));
  const a = Hct.fromInt(argbFromHex(accent));
  const s = Hct.fromInt(argbFromHex(second));
  const base = read(
    new DynamicScheme({
      sourceColorHct: a,
      variant: Variant.VIBRANT,
      contrastLevel: 0,
      isDark: dark,
      specVersion: '2025',
      primaryPalette: TonalPalette.fromHct(a),
      secondaryPalette: TonalPalette.fromHueAndChroma(a.hue, Math.min(a.chroma, 24)),
      tertiaryPalette: TonalPalette.fromHct(s),
      neutralPalette: TonalPalette.fromHueAndChroma(g.hue, Math.min(g.chroma, 20)),
      neutralVariantPalette: TonalPalette.fromHueAndChroma(g.hue, Math.min(g.chroma + 4, 24)),
    }),
  );
  /** The background, lighter or darker by so many steps of tone. */
  const step = (d: number) => hexFromArgb(Hct.from(g.hue, g.chroma, Math.max(0, Math.min(100, g.tone + (dark ? d : -d)))).toInt());
  // his paper writes on a dark background; on a light one, ink of the same colour does
  const ink = contrast(paper, ground) >= 7 ? paper : inkOn(ground);
  const primary = visibleOn(accent, ground);
  const tertiary = visibleOn(second, ground);
  return {
    dark,
    roles: {
      ...base,
      surface: ground,
      'surface-dim': dark ? ground : step(7),
      'surface-bright': dark ? step(18) : ground,
      'surface-container-lowest': dark ? step(-3) : paper,
      'surface-container-low': step(dark ? 4 : 2),
      'surface-container': step(dark ? 7 : 4),
      'surface-container-high': step(dark ? 11 : 6),
      'surface-container-highest': step(dark ? 16 : 9),
      'on-surface': ink,
      'on-surface-variant': quiet(ink, step(dark ? 11 : 6), 0.28, 5),
      outline: quiet(ink, ground, 0.5, 3),
      'outline-variant': mix(ground, ink, 0.24),
      'inverse-surface': ink,
      'inverse-on-surface': inkOn(ink),
      primary,
      'on-primary': inkOn(primary),
      tertiary,
      'on-tertiary': inkOn(tertiary),
    },
  };
}

const vars = (roles: Roles) =>
  Object.entries(roles)
    .map(([k, v]) => `--md-${k}:${v}`)
    .join(';');

/** The colours of the whole interface, light, dark or both by the visitor's device. */
export function siteSchemeCss(ui: SiteUi | undefined): string {
  const look = lookOf(ui);
  const light = `color-scheme:light;${vars(rolesOf(look, false))}`;
  const dark = `color-scheme:dark;${vars(rolesOf(look, true))}`;
  // photos on the whole screen are always seen on the dark one
  const over = `.m-dark{${dark}}`;
  if (look.mode === 'light') return `:root{${light}}${over}`;
  if (look.mode === 'dark') return `:root{${dark}}${over}`;
  return `:root{${light}}@media (prefers-color-scheme:dark){:root{${dark}}}${over}`;
}

/** The colours of a client's gallery. Twice :root, so they win over the ones of the site wherever the browser puts them. */
export function gallerySchemeCss(palette: Palette | null): string {
  const { roles, dark } = galleryRoles(palette);
  const own = `color-scheme:${dark ? 'dark' : 'light'};${vars(roles)}`;
  return `:root:root{${own}}:root .m-dark{${dark ? own : `color-scheme:dark;${vars(rolesOf({ color: palette?.accent ?? ORIGINAL.accent, style: 'tonalSpot' }, true))}`}}`;
}

/** The bar of the phone's browser, in the colour of the page. */
export function themeColors(ui: SiteUi | undefined): { media?: string; color: string }[] {
  const look = lookOf(ui);
  const at = (dark: boolean) => rolesOf(look, dark)['surface-container'];
  if (look.mode !== 'auto') return [{ color: at(look.mode === 'dark') }];
  return [
    { media: '(prefers-color-scheme: light)', color: at(false) },
    { media: '(prefers-color-scheme: dark)', color: at(true) },
  ];
}
