/*
 * Finds faces in a photo, on the server, with no outside service: a small
 * neural network (seven convolutions, about 0.2 s a photo) run in plain
 * JavaScript. It only says where the faces are, never whose they are.
 */
import { DATA, LAYERS } from './faces-model.ts';

/** Side of the square the network looks at. Photos are fitted into its top left corner. */
export const FACE_INPUT = 416;
const CELLS = 13;
const MEAN = [117.001, 114.697, 97.404];
const ANCHORS = [
  [1.603231, 2.094468],
  [6.041143, 7.080126],
  [2.882459, 3.518061],
  [4.266906, 5.178857],
  [9.041765, 10.66308],
];

/** A face, in fractions of the square's side: centre, size and how sure the network is. */
export interface Face {
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
}

interface Grid {
  d: Float32Array;
  /** Side of the (square) grid, and values per cell. */
  n: number;
  c: number;
}

let weights: Map<string, Float32Array> | null = null;
function load() {
  if (weights) return weights;
  const raw = Buffer.from(DATA, 'base64');
  weights = new Map();
  let at = 0;
  for (const [name, size, scale, min] of LAYERS) {
    const w = new Float32Array(size);
    for (let i = 0; i < size; i++) w[i] = raw[at + i] * scale + min;
    at += size;
    weights.set(name, w);
  }
  return weights;
}

const leaky = (d: Float32Array) => {
  for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] *= 0.1;
};

/** Full 3x3 convolution without padding: the first layer. */
function conv3(g: Grid, f: Float32Array, bias: Float32Array): Grid {
  const out = bias.length;
  const n = g.n - 2;
  const d = new Float32Array(n * n * out);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * out;
      for (let k = 0; k < out; k++) d[o + k] = bias[k];
      for (let fy = 0; fy < 3; fy++)
        for (let fx = 0; fx < 3; fx++) {
          const p = ((y + fy) * g.n + x + fx) * g.c;
          for (let c = 0; c < g.c; c++) {
            const v = g.d[p + c];
            const q = ((fy * 3 + fx) * g.c + c) * out;
            for (let k = 0; k < out; k++) d[o + k] += v * f[q + k];
          }
        }
    }
  return { d, n, c: out };
}

/** 1x1 convolution. */
function conv1(g: Grid, f: Float32Array, bias: Float32Array): Grid {
  const out = bias.length;
  const cells = g.n * g.n;
  const d = new Float32Array(cells * out);
  for (let i = 0; i < cells; i++) {
    const o = i * out;
    for (let k = 0; k < out; k++) d[o + k] = bias[k];
    for (let c = 0; c < g.c; c++) {
      const v = g.d[i * g.c + c];
      const q = c * out;
      for (let k = 0; k < out; k++) d[o + k] += v * f[q + k];
    }
  }
  return { d, n: g.n, c: out };
}

/** 3x3 convolution of each channel on its own, padded so the grid keeps its size. */
function depthwise(g: Grid, f: Float32Array): Grid {
  const { n, c } = g;
  const d = new Float32Array(g.d.length);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * c;
      for (let fy = 0; fy < 3; fy++) {
        const py = y + fy - 1;
        if (py < 0 || py >= n) continue;
        for (let fx = 0; fx < 3; fx++) {
          const px = x + fx - 1;
          if (px < 0 || px >= n) continue;
          const p = (py * n + px) * c;
          const q = (fy * 3 + fx) * c;
          for (let k = 0; k < c; k++) d[o + k] += g.d[p + k] * f[q + k];
        }
      }
    }
  return { d, n, c };
}

/** Largest value of each 2x2 block. */
function pool(g: Grid, stride: 1 | 2): Grid {
  const n = Math.ceil(g.n / stride);
  const d = new Float32Array(n * n * g.c).fill(-Infinity);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * g.c;
      for (let py = y * stride; py < Math.min(g.n, y * stride + 2); py++)
        for (let px = x * stride; px < Math.min(g.n, x * stride + 2); px++) {
          const p = (py * g.n + px) * g.c;
          for (let k = 0; k < g.c; k++) if (g.d[p + k] > d[o + k]) d[o + k] = g.d[p + k];
        }
    }
  return { d, n, c: g.c };
}

const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));

function overlap(a: Face, b: Face) {
  const w = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const h = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/** Faces in a FACE_INPUT x FACE_INPUT picture of RGB bytes, surest first. */
export function findFaces(rgb: Uint8Array, minScore = 0.5): Face[] {
  if (rgb.length !== FACE_INPUT * FACE_INPUT * 3) throw new Error('findFaces: wrong picture size');
  const w = load();
  const get = (name: string) => w.get(name)!;
  const input = new Float32Array(rgb.length);
  for (let i = 0; i < rgb.length; i++) input[i] = (rgb[i] - MEAN[i % 3]) / 255;

  let g = conv3({ d: input, n: FACE_INPUT, c: 3 }, get('conv0/filters'), get('conv0/bias'));
  leaky(g.d);
  for (let l = 1; l <= 5; l++) {
    g = conv1(depthwise(pool(g, 2), get(`conv${l}/depthwise_filter`)), get(`conv${l}/pointwise_filter`), get(`conv${l}/bias`));
    leaky(g.d);
  }
  g = conv1(pool(g, 1), get('conv8/filters'), get('conv8/bias'));

  const found: Face[] = [];
  for (let y = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++)
      ANCHORS.forEach(([aw, ah], a) => {
        const p = (y * CELLS + x) * g.c + a * 5;
        const score = sigmoid(g.d[p + 4]);
        if (score < minScore) return;
        found.push({
          x: (x + sigmoid(g.d[p])) / CELLS,
          y: (y + sigmoid(g.d[p + 1])) / CELLS,
          w: (Math.exp(g.d[p + 2]) * aw) / CELLS,
          h: (Math.exp(g.d[p + 3]) * ah) / CELLS,
          score,
        });
      });
  found.sort((a, b) => b.score - a.score);
  return found.filter((f, i) => !found.slice(0, i).some((k) => overlap(f, k) > 0.4));
}
