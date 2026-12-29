/* How much of a light may cover the background where there are words over it, so they are read as well as without it. */
import { contrast, mix } from '../../../lib/palette.ts';

/** The most of any of `lights` that `ground` can take before `ink` on it falls under `min`. */
export function capFor(ink: string, ground: string, lights: string[], min: number): number {
  let most = 1;
  for (const c of lights) {
    let t = 0;
    while (t < 1 && contrast(ink, mix(ground, c, t + 0.02)) >= min) t += 0.02;
    most = Math.min(most, t);
  }
  return most;
}

/** The ground and the pieces over it are painted apart: what each may cover for the two together to stay under `total`. */
export const share = (total: number) => 1 - Math.sqrt(1 - Math.min(1, total));

/** The hottest light: almost white, with a breath of the second colour on a dark background. */
export const hotOf = (star: string, light: boolean) => mix(star, '#ffffff', light ? 0.93 : 0.74);
