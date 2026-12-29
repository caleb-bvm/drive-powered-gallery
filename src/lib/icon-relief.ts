/**
 * The icon of a gallery as an object instead of a flat drawing: polished metal
 * raised on enamel, lit from the upper left. It works on pixels, with no canvas
 * and no libraries, so the server (sharp) and the Studio's preview (a canvas)
 * make the very same picture out of the same drawing.
 */
import { contrast, inkOn, luminance, mix } from './palette.ts';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** The metal: the second colour where it stands out on the main one, or the colour of the words on it. */
export const metalOn = (accent: string, second: string) => (contrast(second, accent) >= 3 ? second : inkOn(accent));

/** Three passes of a box are as good as a round blur. */
function blur(src: Float32Array, n: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius));
  let a = src;
  for (let pass = 0; pass < 6; pass++) {
    const b = new Float32Array(n * n);
    const [step, jump] = pass % 2 ? [n, 1] : [1, n];
    for (let line = 0; line < n; line++) {
      const o = line * jump;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += a[o + Math.min(n - 1, Math.max(0, i)) * step];
      for (let i = 0; i < n; i++) {
        b[o + i * step] = sum / (2 * r + 1);
        sum += a[o + Math.min(n - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step];
      }
    }
    a = b;
  }
  return a;
}

/** How far each pixel of the drawing is from its edge. */
function depth(mask: Float32Array, n: number): Float32Array {
  const d = Float32Array.from(mask, (m) => (m > 0.5 ? 1e4 : 0));
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : d[y * n + x]);
  for (const back of [false, true]) {
    const s = back ? -1 : 1;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const [x, y] = back ? [n - 1 - i, n - 1 - j] : [i, j];
        const k = y * n + x;
        if (d[k]) d[k] = Math.min(d[k], at(x - s, y) + 1, at(x, y - s) + 1, at(x - s, y - s) + 1.414, at(x + s, y - s) + 1.414);
      }
  }
  return d;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * @param mask the drawing, 0 to 1 per pixel, n by n (iconMask in gallery-look.ts, rasterised)
 * @param corner radius of the corners, as a part of the side; 0 fills the square, as phones want it
 */
export function relief(mask: Float32Array, n: number, accent: string, second: string, corner = 0): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(n * n * 4);
  const metal = metalOn(accent, second);
  // silver is a little darker than its shine, or it would look like paper
  const body = luminance(metal) > 0.8 ? mix(metal, accent, 0.12) : metal;
  const [base, shade, shine] = [body, mix(metal, mix(accent, '#000000', 0.55), 0.68), mix(metal, '#ffffff', 0.9)].map(rgb);
  const [field, low, high] = [accent, mix(accent, '#000000', 0.42), mix(accent, '#ffffff', 0.24)].map(rgb);

  // a rounded edge, with a flat top where the drawing is wide
  const edge = n * 0.034;
  const d = depth(mask, n);
  const h = blur(
    d.map((v) => {
      const t = 1 - Math.min(1, v / edge);
      return Math.sqrt(1 - t * t) * edge;
    }),
    n,
    n * 0.0045,
  );
  const cast = blur(mask, n, n * 0.022);
  const touch = blur(mask, n, n * 0.008);
  const get = (a: Float32Array, x: number, y: number) => a[Math.min(n - 1, Math.max(0, Math.round(y))) * n + Math.min(n - 1, Math.max(0, Math.round(x)))];
  const drop = n * 0.022;
  const round = corner * n;

  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      const [u, v] = [(x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5];

      // the enamel: light from above, a fine sunburst engraved under it, darker towards the foot
      const light = 1 - smooth(0, 1.05, Math.hypot(u + 0.2, v + 0.34));
      const away = Math.hypot(u, v);
      const burst = Math.sin(Math.atan2(v, u) * 28) * 0.5 * smooth(0.06, 0.3, away);
      const t = light * 1.5 - 0.62 + burst * 0.15;
      const shadow = 0.5 * get(cast, x - drop * 0.6, y - drop) + 0.28 * touch[k];
      const c = field.map((f, i) => {
        const lit = t > 0 ? f + (high[i] - f) * Math.min(1, t) : f + (low[i] - f) * Math.min(1, -t);
        return lit + (low[i] * 0.45 - lit) * shadow;
      });

      // the metal over it
      const m = mask[k];
      if (m > 0) {
        const gx = (get(h, x + 1, y) - get(h, x - 1, y)) / 2;
        const gy = (get(h, x, y + 1) - get(h, x, y - 1)) / 2;
        const len = Math.hypot(gx, gy, 0.85);
        const [nx, ny, nz] = [-gx / len, -gy / len, 0.85 / len];
        const lamp = Math.max(0, nx * -0.5 + ny * -0.68 + nz * 0.53);
        // what a polished face reflects: a bright band that crosses it at an angle
        const band = smooth(0.55, 1, Math.sin((u * 0.8 + v * 1.15 + nx * 0.35 + ny * 0.5) * 7.2 + 2.1));
        const glow = Math.min(1, band * 0.62 * nz + lamp ** 9 * 0.95);
        const tone = 0.1 + 1.12 * lamp + 0.16 * nz - 0.22 * (v + 0.1);
        for (let i = 0; i < 3; i++) {
          const b = shade[i] + (base[i] - shade[i]) * Math.min(1, Math.max(0, tone));
          c[i] += (b + (shine[i] - b) * glow - c[i]) * m;
        }
      }

      // a grain so fine that it only takes the plastic look away
      const g = (((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) + 1) % 1;
      const grain = (g - 0.5) * 7;
      let a = 1;
      if (round) {
        const q = [Math.abs(u) * n - n / 2 + round, Math.abs(v) * n - n / 2 + round];
        const far = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - round;
        a = Math.min(1, Math.max(0, 0.5 - far));
        // the rim catches the light above and loses it below
        const rim = smooth(-n * 0.03, -n * 0.004, far) * (0.32 - 0.64 * smooth(-0.34, 0.34, v + u * 0.55));
        for (let i = 0; i < 3; i++) c[i] += rim > 0 ? (255 - c[i]) * rim : c[i] * rim;
      }
      for (let i = 0; i < 3; i++) out[k * 4 + i] = c[i] + grain;
      out[k * 4 + 3] = a * 255;
    }
  return out;
}
