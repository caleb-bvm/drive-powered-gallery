/*
 * Words drawn as outlines, for the pictures of the emails: mail programs don't
 * load fonts and the server has none. The letters come from scripts/email-letters.mjs.
 */
import letters from './letters.json' with { type: 'json' };

interface Face {
  glyphs: Record<string, [number, string]>;
  /** Between two letters, in thousandths of the size. */
  kern: Record<string, Record<string, number>>;
}

const FACES = letters as unknown as { display: Face; wide: Face };
export type FaceName = keyof typeof FACES;

/** Only what can be drawn: a letter without its accent when the accented one is missing, and no emoji. */
export function drawable(text: string): string {
  const has = (c: string) => c in FACES.display.glyphs;
  return [...text.normalize('NFC')]
    .map((c) => (has(c) ? c : [...c.normalize('NFD')].filter(has).join('')))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function set(face: FaceName, text: string, track: number) {
  const { glyphs, kern } = FACES[face];
  let x = 0;
  const parts: string[] = [];
  const chars = [...text];
  chars.forEach((c, i) => {
    const [w, d] = glyphs[c] ?? glyphs[' '];
    if (d) parts.push(`<path transform="translate(${x} 0)" d="${d}"/>`);
    x += w + (i < chars.length - 1 ? (kern[c]?.[chars[i + 1]] ?? 0) + track : 0);
  });
  return { width: x, body: parts.join('') };
}

export const widthOf = (face: FaceName, text: string, size: number, track = 0) => (set(face, text, track).width * size) / 1000;

/** One line of text as SVG. `y` is the baseline. */
export function line(face: FaceName, text: string, o: { x: number; y: number; size: number; fill: string; track?: number; anchor?: 'start' | 'middle' | 'end' }): string {
  const { width, body } = set(face, text, o.track ?? 0);
  const k = o.size / 1000;
  const x = o.x - (o.anchor === 'middle' ? (width * k) / 2 : o.anchor === 'end' ? width * k : 0);
  return `<g fill="${o.fill}" transform="translate(${x.toFixed(2)} ${o.y.toFixed(2)}) scale(${k})">${body}</g>`;
}

/** The text in as few lines as `max`, at the largest size that fits the width; lines as even as they can be. */
export function fit(text: string, o: { width: number; max: number; largest: number; smallest: number; track?: number }): { lines: string[]; size: number } {
  const words = text.split(' ').filter(Boolean);
  const wide = (s: string) => widthOf('display', s, 1000, o.track) / 1000;
  let best = { lines: [text], size: 0 };
  const split = (from: number, left: number): string[][] => {
    if (left === 1 || from >= words.length - 1) return [[words.slice(from).join(' ')]];
    const out: string[][] = [[words.slice(from).join(' ')]];
    for (let i = from + 1; i < words.length; i++) for (const rest of split(i, left - 1)) out.push([words.slice(from, i).join(' '), ...rest]);
    return out;
  };
  // long titles have few useful ways to break; twelve words are enough to try them all
  for (const lines of words.length <= 14 ? split(0, o.max) : [greedy(words, o.max)]) {
    // one more line has to be worth it
    const size = Math.min(o.largest, o.width / Math.max(...lines.map(wide)));
    if (size * (1 - 0.18 * (lines.length - 1)) > best.size * (1 - 0.18 * (best.lines.length - 1))) best = { lines, size };
  }
  if (best.size >= o.smallest) return best;
  const cut = greedy(words, o.max).map((l) => {
    let s = l;
    while (s.length > 1 && wide(s) * o.smallest > o.width) s = `${s.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    return s;
  });
  return { lines: cut, size: o.smallest };
}

function greedy(words: string[], max: number): string[] {
  const total = words.join(' ').length;
  const out: string[] = [];
  let now = '';
  for (const w of words) {
    if (now && out.length < max - 1 && now.length + w.length > total / max) {
      out.push(now);
      now = w;
    } else now = now ? `${now} ${w}` : w;
  }
  return [...out, now];
}
