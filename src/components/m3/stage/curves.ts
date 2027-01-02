/* The lines the scenes draw, made to the measure of each name: they enter by one edge of the header and leave by the other. */
import { MAX_POINTS } from './glsl';

/** Enough for a glow; a clean stroke takes all there are. */
const POINTS = 72;

/** Where the words are, in CSS pixels from the corner of the header. */
export interface Place {
  w: number;
  h: number;
  /** size of the letters */
  em: number;
  /** the box of the words of the name */
  name: { x: number; y: number; w: number; h: number };
}

type P = [number, number];

/** A smooth line through some points (Catmull-Rom), as `count` of them, closer together where it turns. */
function through(pts: P[], count: number): P[] {
  const fine: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const at = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      fine.push([at(0), at(1)]);
    }
  }
  fine.push(pts[pts.length - 1]);
  const span = Math.abs(fine[fine.length - 1][0] - fine[0][0]) || 1;
  const way = (i: number) => Math.atan2(fine[i][1] - fine[i - 1][1], fine[i][0] - fine[i - 1][0]);
  const far = [0];
  for (let i = 1; i < fine.length; i++) {
    const bend = i > 1 ? Math.abs(Math.atan2(Math.sin(way(i) - way(i - 1)), Math.cos(way(i) - way(i - 1)))) : 0;
    far.push(far[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]) + bend * span * 0.16);
  }
  const total = far[far.length - 1];
  let j = 0;
  return Array.from({ length: count }, (_, i) => {
    const want = (total * i) / (count - 1);
    while (j < far.length - 2 && far[j + 1] < want) j++;
    const k = Math.min(1, Math.max(0, (want - far[j]) / (far[j + 1] - far[j] || 1)));
    return [fine[j][0] + (fine[j + 1][0] - fine[j][0]) * k, fine[j][1] + (fine[j + 1][1] - fine[j][1]) * k];
  });
}

/** x, y, how far along, width (in letters) */
const pack = (pts: P[], width: (s: number, dx: number, dy: number) => number) => {
  const far = [0];
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const all = pts.flatMap(([x, y], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = far[i] / far[far.length - 1];
    return [x, y, s, width(s, (b[0] - a[0]) / len, (b[1] - a[1]) / len)];
  });
  // the hand changes the width little by little
  const wide = pts.map((_, i) => all[i * 4 + 3]);
  for (let i = 1; i < pts.length - 1; i++) all[i * 4 + 3] = (wide[Math.max(0, i - 2)] + wide[i - 1] + wide[i] + wide[i + 1] + wide[Math.min(pts.length - 1, i + 2)]) / 5;
  return all;
};

/** One line that goes under the name, closes in a heart where it ends and goes on. */
function heart({ w, em, name }: Place, count = POINTS): number[] {
  const foot = name.y + name.h + em * 0.05;
  const s = Math.min(em * 1.05, name.h * 0.95 + em * 0.2);
  // the heart stands beside the last letter, and always whole
  const cx = Math.min(name.x + name.w + s * 0.62, w - s * 0.56);
  const top = foot - s * 0.98;
  const at = (x: number, y: number): P => [cx + x * s, top + y * s];
  return pack(
    through(
      [
        [-em * 0.3, foot - em * 0.02],
        [name.x + name.w * 0.22, foot + em * 0.07],
        [name.x + name.w * 0.62, foot - em * 0.01],
        [Math.max(name.x + name.w * 0.8, cx - s * 0.75), foot + em * 0.05],
        at(-0.1, 0.99),
        at(0.24, 0.72),
        at(0.47, 0.36),
        at(0.42, 0.09),
        at(0.23, 0),
        at(0.07, 0.07),
        at(0, 0.21),
        at(-0.07, 0.07),
        at(-0.23, 0),
        at(-0.42, 0.09),
        at(-0.47, 0.36),
        at(-0.24, 0.72),
        at(0.1, 1.0),
        at(0.55, 1.02),
        [Math.max(cx + s * 1.3, cx + (w - cx) * 0.4), foot - em * 0.2],
        [Math.max(cx + s * 2, cx + (w - cx) * 0.75), foot + em * 0.02],
        [Math.max(cx + s * 2.6, w + em * 0.3), foot - em * 0.3],
      ],
      count,
    ),
    (_, dx, dy) => 0.011 + 0.009 * Math.abs(dx * 0.5 + dy * 0.86),
  );
}

/** One line that comes under the name, climbs from side to side as a tree, and ends at its top. */
function xmastree({ w, h, em, name }: Place): number[] {
  const foot = name.y + name.h + em * 0.08;
  const tall = Math.min(em * 1.5, foot - em * 0.31);
  const room = w - name.x - name.w;
  // thinner where the name leaves little room
  const half = Math.min(tall * 0.36, Math.max(room * 0.44, em * 0.2));
  // on a phone it stands at the end of the name, whole
  const cx = Math.min(name.x + name.w + Math.max(half * 1.5, room * 0.3), w - half * 1.12);
  // the line waves over the whole way, however short the name is
  const run = cx - half * 0.7;
  const rows = 6;
  const zig = Array.from({ length: rows }, (_, i): P[] => {
    const up = i / rows;
    const reach = half * (1 - up) ** 0.9;
    const y = foot - tall * (0.13 + 0.82 * up);
    const s = i % 2 ? 1 : -1;
    // it turns round at each end instead of making a corner
    return [
      [cx, y + tall * 0.045],
      [cx + s * reach * 0.86, y + tall * 0.022],
      [cx + s * reach, y - tall * 0.012],
      [cx + s * reach * 0.84, y - tall * 0.04],
    ];
  }).flat();
  return pack(
    through([[-em * 0.3, foot - em * 0.02], [run * 0.33, foot + em * 0.06], [run * 0.68, foot + em * 0.01], [run, foot + em * 0.05], [cx + half * 0.6, foot + em * 0.03], [cx + half * 0.95, foot - tall * 0.05], ...zig, [cx, foot - tall]], MAX_POINTS),
    (_, dx, dy) => 0.009 + 0.008 * Math.abs(dx * 0.5 + dy * 0.86),
  );
}

/** A flourish of a broad pen: under the name and back, a loop after it, and out. */
function signature({ w, em, name }: Place): number[] {
  const foot = name.y + name.h + em * 0.04;
  const end = name.x + name.w;
  const room = Math.max(0, w - end);
  const loop = Math.min(em * 0.62, Math.max(room * 0.3, em * 0.2));
  const cx = Math.min(end + loop * 1.4, w - loop * 0.5);
  return pack(
    through(
      [
        [-em * 0.4, foot + em * 0.2],
        [name.x + name.w * 0.12, foot + em * 0.1],
        [name.x + name.w * 0.55, foot - em * 0.02],
        [end - em * 0.1, foot - em * 0.1],
        [cx + loop * 0.2, foot - loop * 0.62],
        [cx + loop * 0.42, foot - loop * 1.2],
        [cx + loop * 0.26, foot - loop * 1.62],
        [cx, foot - loop * 1.76],
        [cx - loop * 0.27, foot - loop * 1.58],
        [cx - loop * 0.4, foot - loop * 1.12],
        [cx - loop * 0.1, foot - loop * 0.4],
        [cx + loop * 0.7, foot + loop * 0.06],
        [Math.max(cx + loop * 2, cx + (w - cx) * 0.42), foot - em * 0.12],
        [Math.max(cx + loop * 3, cx + (w - cx) * 0.72), foot - em * 0.3],
        [Math.max(cx + loop * 4, w + em * 0.4), foot - em * 0.16],
      ],
      POINTS,
    ),
    // the nib is wide in one direction and thin in the other
    (s, dx, dy) => (0.015 + 0.042 * Math.abs(dx * 0.5 + dy * 0.86)) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 0.5),
  );
}

/** Two branches of 18 points: one hangs from the top, over the name, and one rises after it. */
function laurel({ w, h, em, name }: Place): number[] {
  const end = Math.min(name.x + name.w + em * 0.3, w - em * 0.75);
  const over = Math.max(em * 0.06, name.y - em * 0.16);
  // on a tall screen it hangs from side to side, near the name, instead of from the top
  const sag = Math.min(over, w * 0.25);
  const hang = over - sag;
  const one: P[] = [
    [-em * 0.2, hang + sag * 0.2],
    [name.x + name.w * 0.25, hang + sag * 0.9],
    [name.x + name.w * 0.62, hang + sag * 0.72],
    [hang ? w + em * 0.3 : Math.min(w + em * 0.1, name.x + name.w + em * 0.7), hang + sag * 0.05],
  ];
  const foot = name.y + name.h;
  const under = hang > 0 && h - foot > em * 3.6 && w - name.x - name.w < em * 1.5;
  const two: P[] = under ? [
    // with no room after the name, it goes below the words
    [name.x + name.w * 0.08, foot + em * 2.5],
    [name.x + name.w * 0.45, foot + em * 2.75],
    [name.x + name.w * 0.85, foot + em * 2.45],
    [w + em * 0.25, foot + em * 1.75],
  ] : [
    [end - em * 0.1, name.y + name.h + em * 0.1],
    [end + (w - end) * 0.22, name.y + name.h * 0.92],
    [end + (w - end) * 0.6, Math.min(h * 0.5, name.y + name.h * 0.5)],
    [w + em * 0.25, Math.max(em * 0.1, h * 0.1)],
  ];
  const thin = (s: number) => 1 - s;
  return [...pack(through(one, 18), thin), ...pack(through(two, 18), thin)];
}

export const curveFor = (kind: string, at: Place): number[] => (kind === 'heart' ? heart(at) : kind === 'lineheart' ? heart(at, MAX_POINTS) : kind === 'xmastree' ? xmastree(at) : kind === 'signature' ? signature(at) : kind === 'laurel' ? laurel(at) : []);
