/*
 * Where a photo's subject is, so that a frame of any shape can crop it well:
 * the faces when there are any, else where the detail and colour gather.
 */
import sharp from 'sharp';
import type { Focus } from './content-types.ts';
import { FACE_INPUT, findFaces, type Face } from './faces.ts';

const pct = (n: number) => Math.min(100, Math.max(0, Math.round(n * 100)));

/** The point between the main faces; the small ones in the background don't pull it. x and y in fractions of the photo. */
export function facesCentre(faces: Face[]): { x: number; y: number } | null {
  if (!faces.length) return null;
  const largest = Math.max(...faces.map((f) => f.w * f.h));
  const main = faces.filter((f) => f.w * f.h >= largest * 0.3);
  const left = Math.min(...main.map((f) => f.x - f.w / 2));
  const right = Math.max(...main.map((f) => f.x + f.w / 2));
  const top = Math.min(...main.map((f) => f.y - f.h / 2));
  const bottom = Math.max(...main.map((f) => f.y + f.h / 2));
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

/** Centre of gravity of edges and strong colour, with the middle of the photo counting more. */
export function detailCentre(rgb: Uint8Array, w: number, h: number): { x: number; y: number } {
  let sum = 0;
  let sx = 0;
  let sy = 0;
  const lum = (i: number) => 0.3 * rgb[i] + 0.59 * rgb[i + 1] + 0.11 * rgb[i + 2];
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = (y * w + x) * 3;
      const edge = Math.abs(lum(i) - lum(i + 3)) + Math.abs(lum(i) - lum(i + w * 3));
      const colour = Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) - Math.min(rgb[i], rgb[i + 1], rgb[i + 2]);
      const dx = x / w - 0.5;
      const dy = y / h - 0.5;
      const v = (edge + 0.35 * colour) * Math.exp(-(dx * dx + dy * dy) / 0.18);
      sum += v;
      sx += v * (x / w);
      sy += v * (y / h);
    }
  return sum ? { x: sx / sum, y: sy / sum } : { x: 0.5, y: 0.5 };
}

/** The point of a photo that must stay in frame, in percent. Never throws: a photo it can't read is centred. */
export async function findFocus(photo: Buffer): Promise<Focus> {
  try {
    const { data, info } = await sharp(photo, { failOn: 'none', limitInputPixels: 400_000_000 })
      .rotate()
      .resize({ width: FACE_INPUT, height: FACE_INPUT, fit: 'inside' })
      .flatten()
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width: w, height: h, channels } = info;
    const rgb = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * channels + (channels < 3 ? 0 : c)];
    // the photo sits in the top left corner of a black square
    const square = new Uint8Array(FACE_INPUT * FACE_INPUT * 3);
    for (let y = 0; y < h; y++) square.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * FACE_INPUT * 3);
    const face = facesCentre(findFaces(square));
    const at = face ? { x: (face.x * FACE_INPUT) / w, y: (face.y * FACE_INPUT) / h } : detailCentre(rgb, w, h);
    return { x: pct(at.x), y: pct(at.y) };
  } catch (e) {
    console.error('[focus]', e);
    return { x: 50, y: 50 };
  }
}
