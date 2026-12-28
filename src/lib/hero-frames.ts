/*
 * The hero fills the screen with whatever photos there are. One that has the
 * screen's shape fills it alone. The others (upright photos on a computer,
 * wide ones on a phone) would lose more than 40% to the crop, so they share it:
 * two or three side by side on wide screens, one above the other on tall ones.
 * A lone one shares it with its neighbour in the slideshow.
 */
export type Shape = 'wide' | 'tall';

/** Typical proportions of the hero: a computer screen, and the photo area of a phone. */
export const FRAME: Record<Shape, number> = { wide: 1.6, tall: 0.75 };
const KEEP = 0.6;

export interface HeroPanel {
  /** Position in the slideshow's list of photos. */
  item: number;
  /** Its part of the frame's width (wide) or height (tall), 0 to 1. */
  part: number;
}

/** The share of a photo left after filling a frame. */
export const kept = (photo: number, frame: number) => Math.min(photo / frame, frame / photo);

/** Groups of two or three, never one alone: 4 makes 2 + 2, 5 makes 3 + 2. `first` is the size preferred. */
function groups(items: number[], first: 2 | 3): number[][] {
  const out: number[][] = [];
  let at = 0;
  while (at < items.length) {
    const left = items.length - at;
    const n = left <= 3 ? (first === 2 && left === 2 ? 2 : left) : first === 3 && left === 4 ? 2 : first;
    out.push(items.slice(at, at + n));
    at += n;
  }
  return out;
}

export function heroFrames(ratios: number[], shape: Shape): HeroPanel[][] {
  const frame = FRAME[shape];
  const misfits = ratios.map((_, i) => i).filter((i) => (shape === 'wide' ? ratios[i] < frame : ratios[i] > frame) && kept(ratios[i], frame) < KEEP);
  let shared: number[][] = [];
  if (misfits.length > 1) shared = groups(misfits, shape === 'wide' ? 3 : 2);
  else if (misfits.length && ratios.length > 1) {
    const [i] = misfits;
    shared = [i + 1 < ratios.length ? [i, i + 1] : [i - 1, i]];
  }
  const inGroup = new Map(shared.flatMap((g) => g.map((i) => [i, g] as const)));
  const out: HeroPanel[][] = [];
  ratios.forEach((_, i) => {
    const g = inGroup.get(i);
    if (!g) return void out.push([{ item: i, part: 1 }]);
    // a group takes the turn of its first photo
    if (g[0] !== i) return;
    const size = g.map((k) => (shape === 'wide' ? ratios[k] : 1 / ratios[k]));
    const sum = size.reduce((a, b) => a + b, 0);
    out.push(g.map((item, k) => ({ item, part: size[k] / sum })));
  });
  return out;
}
