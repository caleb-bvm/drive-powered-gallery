/* How light a scene may get where there are words over it, so they are read as well as without it. */
import { luminance, mix } from '../../../lib/palette.ts';

/** The luminance that `ink` stands, at `min` to 1: the lightest one under light words, the darkest one under dark words. */
export function limitFor(ink: string, ground: string, min: number): number {
  const [i, g] = [luminance(ink), luminance(ground)];
  return i > g ? Math.max(g, (i + 0.05) / min - 0.05) : Math.min(g, (i + 0.05) * min - 0.05);
}

/** The hottest light: almost white, with a breath of the second colour on a dark background. */
export const hotOf = (star: string, light: boolean) => mix(star, '#ffffff', light ? 0.93 : 0.74);
