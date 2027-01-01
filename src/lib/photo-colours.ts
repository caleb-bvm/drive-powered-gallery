/*
 * Colours for the Material 3 Expressive interface taken from the photos of the
 * site, the way a phone takes them from its wallpaper: the library of Google
 * gathers the pixels of each photo in groups of one colour, and ranks the
 * groups by how well a whole interface would grow from them.
 */
import { argbFromRgb, hexFromArgb, QuantizerCelebi, Score } from '@material/material-color-utilities';

/** The colours of one photo and how much of it each one fills, from 0 to 1. */
export type PhotoColours = [argb: number, part: number][];

export interface PhotoColour {
  color: string;
  /** The photo that has the most of it. */
  src: string;
}

/** Side of the square a photo is reduced to before its colours are gathered. */
export const SAMPLE = 112;
const GROUPS = 128;

/** From the raw pixels of a small copy, three bytes each. */
export function gather(rgb: Uint8Array): PhotoColours {
  const pixels: number[] = [];
  for (let i = 0; i + 2 < rgb.length; i += 3) pixels.push(argbFromRgb(rgb[i], rgb[i + 1], rgb[i + 2]));
  return [...QuantizerCelebi.quantize(pixels, GROUPS)].map(([argb, n]) => [argb, n / pixels.length]);
}

/** The best ones of several photos together, each photo counting the same. None in black and white photos. */
export function bestColours(photos: { src: string; colours: PhotoColours }[], most = 6): PhotoColour[] {
  const all = new Map<number, number>();
  const from = new Map<number, { src: string; part: number }>();
  for (const { src, colours } of photos)
    for (const [argb, part] of colours) {
      // whole numbers, as the library counts pixels
      all.set(argb, (all.get(argb) ?? 0) + Math.round(part * 1e5));
      if (part > (from.get(argb)?.part ?? 0)) from.set(argb, { src, part });
    }
  // with nothing suitable the library answers with a blue of its own, which is in no photo
  return Score.score(all, { desired: most, filter: true }).flatMap((argb) => {
    const at = from.get(argb);
    return at ? [{ color: hexFromArgb(argb), src: at.src }] : [];
  });
}
