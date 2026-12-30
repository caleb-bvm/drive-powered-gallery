/*
 * The hero fills the screen with whatever photos there are. On a phone its photo
 * area is close to a square, so every photo fills it alone. On a wide screen the
 * upright ones would lose more than 40% to the crop, so two or three share it,
 * side by side. A lone one shares it with its neighbour in the slideshow.
 */
export type Shape = 'wide' | 'tall';

/** Typical proportions of the hero: a computer screen, and the photo area of a phone. */
export const FRAME: Record<Shape, number> = { wide: 1.6, tall: 1.1 };
const KEEP = 0.6;

export interface HeroPanel {
  /** Position in the slideshow's list of photos. */
  item: number;
  /** Its part of the frame's width, 0 to 1. */
  part: number;
}

/** The share of a photo left after filling a frame. */
export const kept = (photo: number, frame: number) => Math.min(photo / frame, frame / photo);

/** Groups of two or three, never one alone: 4 makes 2 + 2, 5 makes 3 + 2. */
function groups(items: number[]): number[][] {
  const out: number[][] = [];
  let at = 0;
  while (at < items.length) {
    const left = items.length - at;
    const n = left <= 3 ? left : left === 4 ? 2 : 3;
    out.push(items.slice(at, at + n));
    at += n;
  }
  return out;
}

export function heroFrames(ratios: number[], shape: Shape): HeroPanel[][] {
  if (shape === 'tall') return ratios.map((_, item) => [{ item, part: 1 }]);
  const misfits = ratios.map((_, i) => i).filter((i) => ratios[i] < FRAME.wide && kept(ratios[i], FRAME.wide) < KEEP);
  let shared: number[][] = [];
  if (misfits.length > 1) shared = groups(misfits);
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
    const sum = g.reduce((a, k) => a + ratios[k], 0);
    out.push(g.map((item) => ({ item, part: ratios[item] / sum })));
  });
  return out;
}
