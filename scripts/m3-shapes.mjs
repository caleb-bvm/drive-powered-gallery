/*
 * Draws the Material shape library for the web: node scripts/m3-shapes.mjs
 *
 * The corners and roundings of each shape are the ones of MaterialShapes in
 * AndroidX Material 3 (Apache License 2.0). Every outline is measured from its
 * centre at the same 120 angles, so any shape can turn into any other with a
 * plain CSS transition of clip-path. The springs of the Material 3 Expressive
 * motion tokens are written here as linear() curves for the same reason: CSS
 * has no springs.
 *
 * Writes src/components/m3/shapes.css and src/components/m3/shape-data.ts
 */
import fs from 'node:fs';
import path from 'node:path';

const N = 120;
const rad = (d) => (d * Math.PI) / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / (len(a) || 1));
const turn = (p, deg, c = [0, 0]) => {
  const [x, y] = sub(p, c);
  const a = rad(deg);
  return add([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], c);
};

/** The outline of a polygon with round corners: [[x, y], radius][] to a dense list of points. */
function outline(vertices) {
  const n = vertices.length;
  const at = (i) => vertices[(i + n) % n];
  const cut = vertices.map(([p, r], i) => {
    if (!r) return 0;
    const a = unit(sub(at(i - 1)[0], p));
    const b = unit(sub(at(i + 1)[0], p));
    const cos = a[0] * b[0] + a[1] * b[1];
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    return sin > 1e-3 ? (r * (cos + 1)) / sin : 0;
  });
  // two corners that share a side too short for both get their part of it
  const share = vertices.map(([p], i) => {
    const side = len(sub(at(i + 1)[0], p));
    const both = cut[i] + cut[(i + 1) % n];
    return both > side ? side / both : 1;
  });
  const out = [];
  vertices.forEach(([p, r], i) => {
    const allowed = cut[i] * Math.min(share[(i - 1 + n) % n], share[i]);
    if (!cut[i] || allowed < 1e-5) return out.push(p);
    const a = unit(sub(at(i - 1)[0], p));
    const b = unit(sub(at(i + 1)[0], p));
    const R = (r * allowed) / cut[i];
    const centre = add(p, mul(unit(add(a, b)), Math.hypot(R, allowed)));
    const from = sub(add(p, mul(a, allowed)), centre);
    const to = sub(add(p, mul(b, allowed)), centre);
    const t0 = Math.atan2(from[1], from[0]);
    let d = Math.atan2(to[1], to[0]) - t0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    for (let k = 0; k <= 24; k++) out.push(add(centre, [R * Math.cos(t0 + (d * k) / 24), R * Math.sin(t0 + (d * k) / 24)]));
  });
  return out;
}

/** Into the square from 0 to 1, keeping its proportions. */
function fitted(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = Math.max(x1 - x0, y1 - y0);
  return points.map(([x, y]) => [(x - (x0 + x1) / 2) / side + 0.5, (y - (y0 + y1) / 2) / side + 0.5]);
}

/** How far the outline is from the centre at each of the angles, clockwise from the top. */
function radii(points) {
  return Array.from({ length: N }, (_, i) => {
    const a = rad((360 * i) / N - 90);
    const d = [Math.cos(a), Math.sin(a)];
    let far = 0;
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length];
      const u = sub(p, [0.5, 0.5]);
      const v = sub(q, p);
      const det = d[0] * -v[1] + v[0] * d[1];
      if (Math.abs(det) < 1e-12) return;
      const t = (u[0] * -v[1] + v[0] * u[1]) / det;
      const s = (d[0] * u[1] - d[1] * u[0]) / det;
      if (t > far && s >= -1e-9 && s <= 1 + 1e-9) far = t;
    });
    return far;
  });
}

function repeated(points, reps, mirroring) {
  const c = [0.5, 0.5];
  if (!mirroring) return Array.from({ length: points.length * reps }, (_, i) => [turn(points[i % points.length][0], (Math.floor(i / points.length) * 360) / reps, c), points[i % points.length][1]]);
  const angle = points.map(([p]) => (Math.atan2(p[1] - 0.5, p[0] - 0.5) * 180) / Math.PI);
  const dist = points.map(([p]) => len(sub(p, c)));
  const section = 360 / (reps * 2);
  const out = [];
  for (let it = 0; it < reps * 2; it++)
    points.forEach((_, index) => {
      const i = it % 2 === 0 ? index : points.length - 1 - index;
      if (i > 0 || it % 2 === 0) {
        const a = rad(section * it + (it % 2 === 0 ? angle[i] : section - angle[i] + 2 * angle[0]));
        out.push([add(mul([Math.cos(a), Math.sin(a)], dist[i]), c), points[i][1]]);
      }
    });
  return out;
}

const custom = (points, reps, mirroring = false) => outline(repeated(points.map(([x, y, r = 0]) => [[x, y], r]), reps, mirroring));
const regular = (n, r, spin) => outline(Array.from({ length: n }, (_, i) => [turn([1, 0], (360 * i) / n + spin), Array.isArray(r) ? r[i] : r]));
const cookie = (n, inner, r, spin = 0) => outline(Array.from({ length: n * 2 }, (_, i) => [turn([i % 2 ? inner : 1, 0], (180 * i) / n + spin), r]));
const circle = () => Array.from({ length: 360 }, (_, i) => turn([1, 0], i));
const square = (r) => outline([[[1, 1], r], [[0, 1], r], [[0, 0], r], [[1, 0], r]]);

/* The shapes that look like a star are left out on purpose: the site has no star mark. */
/* prettier-ignore */
const SHAPES = {
  circle: circle(),
  square: square(0.3),
  slanted: custom([[0.926, 0.97, 0.189], [-0.021, 0.967, 0.187]], 2),
  arch: regular(4, [1, 1, 0.2, 0.2], -135),
  oval: circle().map(([x, y]) => turn([x, y * 0.64], -45)),
  pill: custom([[0.961, 0.039, 0.426], [1.001, 0.428], [1, 0.609, 1]], 2, true),
  pentagon: custom([[0.5, -0.009, 0.172], [1.03, 0.365, 0.164], [0.828, 0.97, 0.169]], 1, true),
  gem: custom([[0.499, 1.023, 0.241], [-0.005, 0.792, 0.208], [0.073, 0.258, 0.228], [0.433, 0, 0.491]], 1, true),
  cookie4: custom([[1.237, 1.236, 0.258], [0.5, 0.918, 0.233]], 4),
  cookie6: custom([[0.723, 0.884, 0.394], [0.5, 1.099, 0.398]], 6),
  cookie7: cookie(7, 0.75, 0.5, -90),
  cookie9: cookie(9, 0.8, 0.5, -90),
  cookie12: cookie(12, 0.8, 0.5, -90),
  ghostish: custom([[0.5, 0, 1], [1, 0, 1], [1, 1.14, 0.254], [0.575, 0.906, 0.253]], 1, true),
  clover4: custom([[0.5, 0.074], [0.725, -0.099, 0.476]], 4, true),
  clover8: custom([[0.5, 0.036], [0.758, -0.101, 0.209]], 8),
  puffyDiamond: custom([[0.87, 0.13, 0.146], [0.818, 0.357], [1, 0.332, 0.853]], 4, true),
  bun: custom([[0.796, 0.5], [0.853, 0.518, 1], [0.992, 0.631, 1], [0.968, 1, 1]], 2, true),
  heart: custom([[0.5, 0.268, 0.016], [0.792, -0.066, 0.958], [1.064, 0.276, 1], [0.501, 0.946, 0.129]], 1, true),
};

const data = Object.fromEntries(Object.entries(SHAPES).map(([id, points]) => [id, radii(fitted(points))]));

/* Springs: damping ratio and stiffness of the expressive scheme, and of the standard one where the eye should not see a bounce */
const SPRINGS = {
  'fast-spatial': [0.6, 800],
  'default-spatial': [0.8, 380],
  'slow-spatial': [0.8, 200],
  'fast-effects': [1, 3800],
  'default-effects': [1, 1600],
  'slow-effects': [1, 800],
};

function spring([z, k]) {
  const w = Math.sqrt(k);
  const at = (t) => {
    if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  };
  let end = 0;
  for (let t = 0; t < 3; t += 0.001) if (Math.abs(1 - at(t)) > 0.002) end = t;
  const steps = 32;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : Number(at((end * i) / steps).toFixed(4))));
  return { ms: Math.round((end * 1000) / 10) * 10, curve: `linear(${points.join(', ')})` };
}

const pct = (v) => `${Number((v * 100).toFixed(2))}%`;
const polygon = (r) =>
  `polygon(${r
    .map((d, i) => {
      const a = rad((360 * i) / N - 90);
      return `${pct(0.5 + d * Math.cos(a))} ${pct(0.5 + d * Math.sin(a))}`;
    })
    .join(', ')})`;
const kebab = (s) => s.replace(/([A-Z])/g, '-$1').toLowerCase();

const out = path.join(process.cwd(), 'src', 'components', 'm3');
const note = 'Written by scripts/m3-shapes.mjs. Change it there and run it again.';
fs.writeFileSync(
  path.join(out, 'shapes.css'),
  `/* ${note} */\n\n:root {\n${Object.entries(data)
    .map(([id, r]) => `  --shape-${kebab(id)}: ${polygon(r)};`)
    .join('\n')}\n}\n\n:root {\n${Object.entries(SPRINGS)
    .map(([id, s]) => {
      const { ms, curve } = spring(s);
      return `  --spring-${id}-time: ${ms}ms;\n  --spring-${id}: ${ms}ms ${curve};`;
    })
    .join('\n')}\n}\n`,
);
fs.writeFileSync(
  path.join(out, 'shape-data.ts'),
  `/* ${note} */\n\n/** How far each outline is from its centre (1 = the side of the square it lives in), at ${N} angles, clockwise from the top. */\nexport const SHAPE_RADII = {\n${Object.entries(data)
    .map(([id, r]) => `  ${id}: [${r.map((d) => Number(d.toFixed(4))).join(', ')}],`)
    .join('\n')}\n} as const satisfies Record<string, readonly number[]>;\n\nexport type ShapeId = keyof typeof SHAPE_RADII;\n`,
);
console.log(Object.keys(data).length, 'shapes,', Object.keys(SPRINGS).length, 'springs');
