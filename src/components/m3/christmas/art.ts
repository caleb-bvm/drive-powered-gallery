/*
 * What the Christmas of this interface is painted with: the Material shapes on a
 * canvas, in the full colours of the season whatever the palette of the site is.
 * The pieces shared with the original one (its lamps, its glow) come from there.
 */
import { LAMPS, NIGHT, plate, rgba, to, WARM, WHITE, type C2, type RGB } from '@/components/site/retro/xmas-art';
import { SHAPE_RADII, type ShapeId } from '../shape-data';

export { dice, glow, LAMPS, NIGHT, plate, rgba, stamp, to, WARM, WHITE, type C2, type RGB } from '@/components/site/retro/xmas-art';

export const RED: RGB = [214, 34, 44];
export const GREEN: RGB = [20, 122, 74];
export const BLUE: RGB = [44, 104, 214];
export const PINK: RGB = [240, 88, 142];
export const GOLD: RGB = [255, 190, 74];
export const CREAM: RGB = [255, 244, 222];

interface Trace {
  turn?: number;
  /** Squashed or stretched. */
  sx?: number;
  sy?: number;
  /** Half way to another shape, 0 to 1 (a little more, and it overshoots). */
  into?: ShapeId;
  u?: number;
  /** One of every `skip` points: 1 for what is big, 2 for a bulb. */
  skip?: number;
}

/** Adds the outline of a shape to the path, `size` across, around a point. */
export function addShape(c: C2, id: ShapeId, x: number, y: number, size: number, { turn = 0, sx = 1, sy = 1, into, u = 0, skip = 1 }: Trace = {}) {
  const a = SHAPE_RADII[id];
  const b = into ? SHAPE_RADII[into] : a;
  for (let i = 0; i < a.length; i += skip) {
    const r = (a[i] + (b[i] - a[i]) * u) * size;
    const at = (i / a.length) * Math.PI * 2 - Math.PI / 2 + turn;
    const [px, py] = [x + Math.cos(at) * r * sx, y + Math.sin(at) * r * sy];
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
}

export function fillShape(c: C2, colour: string, id: ShapeId, x: number, y: number, size: number, how?: Trace) {
  c.fillStyle = colour;
  c.beginPath();
  addShape(c, id, x, y, size, how);
  c.fill();
}

/** From 0 to 1 with the bounce of a spatial spring. */
export const spring = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6.2 * u) * Math.cos(9 * u));

/** The gust that runs along everything that hangs, every so often: how far it pushes at `x` (0 to 1). */
export function gust(t: number, x: number, every = 11) {
  const since = (((t - x * 1.6 - 4) % every) + every) % every;
  return t < 4 ? 0 : Math.exp(-since * 0.75) * Math.sin(since * 4.4);
}

/** The ornaments that hang from the garland, each of a shape. `r` is half its size; the thread ties at the middle of the top edge of a box 2.4r by 2.7r. */
export const ORNAMENTS = 5;
export function ornament(n: number, r: number, k: number): HTMLCanvasElement {
  return plate(r * 2.4, r * 2.7, k, (c) => {
    c.translate(r * 1.2, r * 1.5);
    c.fillStyle = rgba(GOLD);
    c.beginPath();
    c.roundRect(-r * 0.24, -r * 1.3, r * 0.48, r * 0.5, r * 0.14);
    c.fill();
    if (n === 0) {
      // a peppermint
      fillShape(c, rgba(CREAM), 'circle', 0, 0, r * 2);
      c.save();
      c.clip();
      c.fillStyle = rgba(RED);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const edge = (at: number, far: number) => [Math.cos(at) * far, Math.sin(at) * far] as const;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(...edge(a + 0.5, r * 0.6), ...edge(a, r * 1.1));
        c.lineTo(...edge(a + 0.52, r * 1.1));
        c.quadraticCurveTo(...edge(a + 1, r * 0.6), 0, 0);
        c.fill();
      }
      c.restore();
    } else if (n === 1) {
      fillShape(c, rgba(GREEN), 'cookie9', 0, 0, r * 2.05);
      fillShape(c, rgba(GOLD), 'clover8', 0, 0, r * 1.15);
      fillShape(c, rgba(CREAM), 'circle', 0, 0, r * 0.5);
    } else if (n === 2) {
      fillShape(c, rgba(RED), 'circle', 0, 0, r * 2);
      c.save();
      c.clip();
      // a wavy band, as the indicators of this interface
      for (const [y, tone, wide] of [[-0.22, CREAM, 0.17], [0.16, GOLD, 0.17], [0.54, CREAM, 0.17]] as const) {
        c.strokeStyle = rgba(tone);
        c.lineWidth = r * wide;
        c.beginPath();
        for (let x = -1.1; x <= 1.1; x += 0.08) c.lineTo(x * r, (y + Math.sin(x * 8) * 0.09) * r);
        c.stroke();
      }
      c.restore();
    } else if (n === 3) {
      fillShape(c, rgba(PINK), 'heart', 0, r * 0.05, r * 2.1);
      fillShape(c, rgba(to(PINK, WHITE, 0.55)), 'heart', 0, r * 0.05, r * 1.15);
    } else {
      fillShape(c, rgba(BLUE), 'cookie4', 0, 0, r * 2.1, { turn: Math.PI / 4 });
      for (let i = 0; i < 6; i++) fillShape(c, rgba(to(BLUE, WHITE, 0.72)), 'circle', Math.cos((i / 3) * Math.PI) * r * 0.56, Math.sin((i / 3) * Math.PI) * r * 0.56, r * 0.28);
      fillShape(c, rgba(GOLD), 'circle', 0, 0, r * 0.42);
    }
    // the light of the room on it
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.ellipse(-r * 0.46, -r * 0.5, r * 0.22, r * 0.12, -0.75, 0, 7);
    c.fill();
  });
}

/** A light made of a shape: lit by `level`, and with a paler heart. */
export function lamp(c: C2, colour: number, level: number, x: number, y: number, size: number, id: ShapeId, how: Trace) {
  const tone = LAMPS[colour];
  fillShape(c, rgba(to(to(tone, NIGHT, 0.42), to(tone, WHITE, 0.06), level)), id, x, y, size, how);
  c.globalAlpha = 0.25 + 0.6 * level;
  fillShape(c, rgba(to(tone, WHITE, 0.3 + 0.4 * level)), id, x, y + size * 0.04, size * 0.52, how);
  c.globalAlpha = 1;
}

/** Shapes of the lights, and of the snow. None of them has points. */
export const BULBS: ShapeId[] = ['cookie6', 'clover4', 'pill', 'gem', 'cookie9', 'heart', 'cookie4', 'oval'];
export const FLAKES: ShapeId[] = ['cookie6', 'clover4', 'clover8', 'cookie9', 'cookie4', 'circle'];
export const warmTo = (u: number) => rgba(to(WARM, WHITE, u));
