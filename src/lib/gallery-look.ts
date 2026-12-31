/**
 * Two more choices of each client's gallery, beside its colours (palette.ts):
 * what moves in its header when it opens, and the icon of its tab and of
 * its shortcut on a phone.
 */
import { LETTERS } from './icon-letters.ts';
import { ORIGINAL, themeVars, type Palette } from './palette.ts';

/* ---- what moves behind the name (components/site/stage draws each one) ---- */

export const HEADERS = [
  { id: 'orbit', name: 'Ring and star', hint: 'The original' },
  { id: 'crown', name: 'Crown', hint: 'Set on the first letter' },
  { id: 'butterflies', name: 'Butterflies', hint: 'They fly across, some stay' },
  { id: 'starlight', name: 'Starlight', hint: 'A sky that twinkles' },
  { id: 'comet', name: 'Comet', hint: 'Crosses the whole header' },
  { id: 'rays', name: 'Rays', hint: 'Light that breaks through the name' },
  { id: 'rings', name: 'Two rings', hint: 'Gold, linked at the end' },
  { id: 'heart', name: 'One-line heart', hint: 'A line that draws it' },
  { id: 'laurel', name: 'Laurel', hint: 'Leaves open one by one' },
  { id: 'signature', name: 'Signature', hint: 'A stroke of gold ink' },
  { id: 'confetti', name: 'Confetti', hint: 'Thrown, and it goes on falling' },
  // clean strokes in flat colours (components/site/stage/lines.ts)
  { id: 'orbits', name: 'Orbits', hint: 'The ring, with fine circles', quiet: true },
  { id: 'starburst', name: 'Starburst', hint: 'Fine rays around the name', quiet: true },
  { id: 'sparkles', name: 'Sparkles', hint: 'They open and close', quiet: true },
  { id: 'stripes', name: 'Stripes', hint: 'Four bands, from the seventies', quiet: true },
  { id: 'lineheart', name: 'Heart and echoes', hint: 'One stroke that repeats', quiet: true },
  { id: 'globe', name: 'Globe', hint: 'It turns, with a star around', quiet: true },
  { id: 'retrosun', name: 'Retro sun', hint: 'It rises over the horizon', quiet: true },
  { id: 'waves', name: 'Waves', hint: 'A ribbon of fine threads', quiet: true },
  { id: 'tiara', name: 'Line crown', hint: 'Lands on the first letter', quiet: true },
  { id: 'flutter', name: 'Line butterflies', hint: 'A few, that come and go', quiet: true },
  { id: 'links', name: 'Linked circles', hint: 'Two that meet, like rings', quiet: true },
  { id: 'daisies', name: 'Daisies', hint: 'Open flowers that turn', quiet: true },
  // the same strokes, for December (components/site/stage/xmas.ts)
  { id: 'snowfall', name: 'Snowfall', hint: 'Snowflakes that turn as they fall', xmas: true },
  { id: 'lights', name: 'String lights', hint: 'Bulbs that light in turns', xmas: true },
  { id: 'xmastree', name: 'One-line tree', hint: 'A stroke that climbs to its star', xmas: true },
  { id: 'ornaments', name: 'Ornaments', hint: 'They drop in and swing', xmas: true },
  { id: 'pinegarland', name: 'Pine garland', hint: 'Branches with berries in threes', xmas: true },
  { id: 'northstar', name: 'Star of Bethlehem', hint: 'The sky turns around it', xmas: true },
  { id: 'pines', name: 'Snowy pines', hint: 'A small forest under the moon', xmas: true },
  { id: 'none', name: 'Only the name', hint: 'Nothing moves' },
] as const;

export type HeaderId = (typeof HEADERS)[number]['id'];
export const DEFAULT_HEADER: HeaderId = 'orbit';

export const cleanHeader = (v: unknown): HeaderId => HEADERS.find((h) => h.id === v)?.id ?? DEFAULT_HEADER;

/* ---- the icon ------------------------------------------------------------ */

/** Drawn in a square of 100, in one colour; "#bg" stands for the colour behind. */
const round = (d: string, w = 7) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const solid = (d: string) => `<path d="${d}" fill="currentColor"/>`;
const cut = (d: string, w = 5) => `<path d="${d}" fill="none" stroke="#bg" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number, fill = 'currentColor') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const turned = (n: number, body: string, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + (i * 360) / n} 50 50)">${body}</g>`).join('');

export const ICONS: { id: string; name: string; art: string }[] = [
  { id: 'star', name: 'Star', art: solid('M50 4 55 37 72 28 63 45 96 50 63 55 72 72 55 63 50 96 45 63 28 72 37 55 4 50 37 45 28 28 45 37Z') },
  { id: 'heart', name: 'Heart', art: solid('M50 86C20 66 9 50 9 34 9 21 19 12 30 12c9 0 16 5 20 13 4-8 11-13 20-13 11 0 21 9 21 22 0 16-11 32-41 52Z') },
  { id: 'crown', name: 'Crown', art: solid('M16 68 9 31 31 46 50 18 69 46 91 31 84 68Z') + solid('M16 75H84V85H16Z') + dot(9, 26, 6) + dot(50, 13, 6) + dot(91, 26, 6) },
  { id: 'butterfly', name: 'Butterfly', art: solid('M47 46C40 24 24 12 12 18 4 23 8 48 24 54 14 58 15 76 26 82 37 86 45 70 47 58Z') + solid('M53 46C60 24 76 12 88 18 96 23 92 48 76 54 86 58 85 76 74 82 63 86 55 70 53 58Z') + round('M50 38V72', 5) + round('M50 38C48 28 43 22 38 20M50 38C52 28 57 22 62 20', 3) },
  { id: 'flower', name: 'Flower', art: turned(6, '<ellipse cx="50" cy="25" rx="14" ry="20" fill="currentColor"/>') + dot(50, 50, 13, '#bg') + dot(50, 50, 8) },
  { id: 'rings', name: 'Two rings', art: '<g fill="none" stroke="currentColor" stroke-width="8"><circle cx="35" cy="58" r="25"/><circle cx="65" cy="58" r="25"/></g>' + solid('M35 10 45 20 35 31 25 20Z') },
  { id: 'diamond', name: 'Diamond', art: solid('M27 18H73L93 42 50 88 7 42Z') + cut('M9 42H91M34 42 50 84 66 42 50 20Z', 4) },
  { id: 'bow', name: 'Bow', art: solid('M44 44C30 22 12 20 8 26 4 36 4 54 9 64 15 70 32 64 44 52Z') + solid('M56 44C70 22 88 20 92 26 96 36 96 54 91 64 85 70 68 64 56 52Z') + solid('M42 58 24 88 36 86 42 94 50 62 58 94 64 86 76 88 58 58Z') + dot(50, 49, 13, '#bg') + dot(50, 49, 9) },
  { id: 'cake', name: 'Cake', art: solid('M14 58c0-6 4-10 10-10h52c6 0 10 4 10 10v28H14Z') + cut('M14 64c6 8 12 8 18 0 6 8 12 8 18 0 6 8 12 8 18 0 6 8 12 8 18 0', 5) + round('M50 32V48', 7) + solid('M50 8c7 8 8 11 8 14a8 8 0 0 1-16 0c0-3 1-6 8-14Z') },
  { id: 'balloon', name: 'Balloon', art: solid('M50 8c17 0 28 12 28 28 0 17-14 32-28 32S22 53 22 36C22 20 33 8 50 8Z') + solid('M50 64 58 76H42Z') + round('M50 76c0 8-8 8-5 17', 4) + cut('M36 33c1-7 5-11 11-12', 5) },
  { id: 'toast', name: 'Toast', art: '<g transform="rotate(14 30 50)">' + solid('M17 14H43L40 40C39 50 21 50 20 40Z') + round('M30 48V82M20 84H40', 6) + '</g><g transform="rotate(-14 70 50)">' + solid('M57 14H83L80 40C79 50 61 50 60 40Z') + round('M70 48V82M60 84H80', 6) + '</g>' },
  { id: 'cap', name: 'Graduation cap', art: solid('M50 18 97 41 50 64 3 41Z') + solid('M23 57V74C36 86 64 86 77 74V57L50 70Z') + round('M89 44V70', 5) + dot(89, 74, 6) },
  { id: 'cross', name: 'Cross', art: solid('M43 8H57V32H80V46H57V92H43V46H20V32H43Z') },
  { id: 'dove', name: 'Dove', art: solid('M6 34c10 1 18 5 25 12C31 28 42 12 62 8 58 18 60 28 66 35c3-7 9-11 15-10 5 0 8 3 10 7l6 4-7 3c-1 24-17 39-38 40L30 93l4-17C20 70 10 54 6 34Z') + dot(81, 34, 2.6, '#bg') },
  { id: 'sun', name: 'Sun', art: dot(50, 50, 20) + turned(8, round('M50 10V20', 8)) },
  { id: 'moon', name: 'Moon', art: solid('M62 8A43 43 0 1 0 92 66 36 36 0 0 1 62 8Z') + solid('M77 14 80 25 91 28 80 31 77 42 74 31 63 28 74 25Z') },
  { id: 'leaf', name: 'Leaf', art: solid('M88 12C42 12 14 32 14 60c0 8 3 14 7 19 36 8 67-14 67-67Z') + cut('M66 34 26 74', 5) + round('M26 74 13 88', 6) },
  { id: 'note', name: 'Music note', art: '<g transform="rotate(-18 28 76)"><ellipse cx="28" cy="76" rx="16" ry="12" fill="currentColor"/></g><g transform="rotate(-18 72 68)"><ellipse cx="72" cy="68" rx="16" ry="12" fill="currentColor"/></g>' + solid('M36 20 88 10V68H80V30L44 37V76H36Z') },
  { id: 'camera', name: 'Camera', art: solid('M12 30H30L37 18H63L70 30H88C92 30 95 33 95 37V76C95 80 92 83 88 83H12C8 83 5 80 5 76V37C5 33 8 30 12 30Z') + dot(50, 56, 20, '#bg') + dot(50, 56, 12) },
  { id: 'paw', name: 'Paw', art: solid('M50 48c14 0 28 16 28 29 0 9-7 13-15 11-9-2-17-2-26 0-8 2-15-2-15-11 0-13 14-29 28-29Z') + ['16 45 9 12', '36 24 10 14', '64 24 10 14', '84 45 9 12'].map((e) => e.split(' ')).map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="currentColor"/>`).join('') },
];

/** The initials of a client: up to three of the letters the site has drawn. */
export const cleanInitials = (v: string) =>
  [...v.toUpperCase()]
    .map((c) => (c === 'Ñ' ? c : c.normalize('NFD')[0]))
    .filter((c) => c in LETTERS)
    .slice(0, 3)
    .join('');

/** "crown", "=S&A" for initials, or null for the site's own icon. */
export function cleanIcon(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  if (v.startsWith('=')) {
    const t = cleanInitials(v.slice(1));
    return t ? `=${t}` : null;
  }
  return ICONS.some((i) => i.id === v) ? v : null;
}

/** The first letters of the names on an album: "Sofía & Andrés" gives "S&A", "Valeria Guadalupe" gives "VG". */
export function initialsOf(name: string): string {
  const [a, b] = name.split(/\s*(?:&|\+|\by\b|\band\b)\s*/i).filter(Boolean);
  if (a && b) return cleanInitials(`${a[0]}&${b[0]}`);
  return cleanInitials(
    name
      .split(/\s+/)
      .map((w) => w[0] ?? '')
      .slice(0, 2)
      .join(''),
  );
}

function initialsArt(text: string): string {
  const gap = 5;
  let x = 0;
  const parts = [...text].map((c) => {
    const [w, d] = LETTERS[c];
    const at = x;
    x += w + gap;
    return `<path transform="translate(${at} 0)" d="${d}"/>`;
  });
  const wide = x - gap;
  // 142 is the height of a capital, the tilde of the Ñ stands above it
  const tilde = text.includes('Ñ') ? 24 : 0;
  const k = Math.min(70 / (142 + tilde), 78 / wide);
  return `<g fill="currentColor" stroke="currentColor" stroke-width="3" fill-rule="evenodd" transform="translate(${(50 - (wide * k) / 2).toFixed(2)} ${(50 + ((142 + tilde) / 2) * k).toFixed(2)}) scale(${k.toFixed(4)})">${parts.join('')}</g>`;
}

const artOf = (icon: string) => (icon.startsWith('=') ? initialsArt(icon.slice(1)) : (ICONS.find((i) => i.id === icon)?.art ?? ''));

/** The drawing in white on black, for icon-relief.ts to raise it. */
export const iconMask = (icon: string) => iconSvg(icon, '#000000', '#ffffff', 0).replace('<svg ', '<svg width="100" height="100" ');

/** The whole icon, flat, as small tabs and emails need it: the drawing on the main colour of the gallery. `corner` 0 fills the square, as phones want it. */
export function iconSvg(icon: string, bg: string, ink: string, corner = 22): string {
  const art = artOf(icon);
  const pad = icon.startsWith('=') ? 1 : 0.7;
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${corner}" fill="${bg}"/><g transform="translate(${50 - 50 * pad} ${50 - 50 * pad}) scale(${pad})">${art}</g></svg>`;
  return s.replaceAll('#bg', bg).replaceAll('currentColor', ink);
}

/** Only the drawing, in the colour of the text around it: what stood in the colour behind is left open. */
export function iconGlyph(icon: string): string {
  const art = artOf(icon);
  const cut = art.replaceAll('#bg', '#000').replaceAll('currentColor', '#fff');
  return `<svg class="gglyph" viewBox="0 0 100 100" aria-hidden="true"><mask id="gglyph" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">${cut}</mask><rect width="100" height="100" fill="currentColor" stroke="none" mask="url(#gglyph)"/></svg>`;
}

export const iconColors = (p: Palette | null) => {
  const c = p ?? ORIGINAL;
  return { bg: c.accent, ink: p ? themeVars(c)['--a-ink'] : '#ffffff' };
};

/**
 * Where the icon is served. The address says everything it shows, so it never needs to ask whose gallery it is.
 * With a size it is the one of the phone, in relief (icon-relief.ts), and the second colour (k) goes in it too;
 * addresses without it, from before, go on giving the flat one.
 */
export const iconUrl = (icon: string, p: Palette | null, size: number | 'svg') => `/api/icon?i=${encodeURIComponent(icon)}&c=${(p ?? ORIGINAL).accent.slice(1)}${size === 'svg' ? '' : `&k=${(p ?? ORIGINAL).second.slice(1)}`}&s=${size}`;
