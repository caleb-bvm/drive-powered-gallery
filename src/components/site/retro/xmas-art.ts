/*
 * What the Christmas of the public site is painted with: the colours of its
 * lights, the glow around them, the pine and the glass. Everything that doesn't
 * move is painted once on a canvas of its own and stamped from there, so a frame
 * costs a few hundred stamps and nothing else.
 */

export type C2 = CanvasRenderingContext2D;
export type RGB = readonly [number, number, number];

/** The old ceramic bulbs: warm red, amber, green, blue and pink. */
export const LAMPS: RGB[] = [
  [255, 62, 44],
  [255, 176, 46],
  [38, 214, 104],
  [52, 138, 255],
  [255, 92, 158],
];
export const AMBER = LAMPS[1];
export const WARM: RGB = [255, 206, 122];

export const rgba = ([r, g, b]: RGB, a = 1) => `rgba(${r},${g},${b},${a})`;
/** Towards another colour, 0 to 1. */
export const to = (a: RGB, b: RGB, u: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * u)) as unknown as RGB;
export const WHITE: RGB = [255, 255, 255];
export const NIGHT: RGB = [6, 14, 12];

/** The same numbers every time, so nothing changes place when the window does. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canvas in CSS pixels, painted once. */
export function plate(w: number, h: number, k: number, paint: (c: C2) => void): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(w * k));
  el.height = Math.max(1, Math.ceil(h * k));
  const c = el.getContext('2d');
  if (c) {
    c.setTransform(k, 0, 0, k, 0, 0);
    paint(c);
  }
  return el;
}

/** The bloom of a light: hot in the middle, long and thin at the end. */
export function glow(colour: RGB, size = 128): HTMLCanvasElement {
  return plate(size, size, 1, (c) => {
    const r = size / 2;
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const a = 0.9 * Math.exp(-u * 5.2) * (1 - u) + 0.1 * (1 - u) ** 2;
      g.addColorStop(u, rgba(to(colour, WHITE, 0.45 * Math.max(0, 1 - u * 5)), a));
    }
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
  });
}

/** Stamps a glow with its middle on a point. */
export function stamp(c: C2, img: HTMLCanvasElement, x: number, y: number, rx: number, alpha: number, ry = rx) {
  if (alpha < 0.01) return;
  c.globalAlpha = Math.min(1, alpha);
  c.drawImage(img, x - rx, y - ry, rx * 2, ry * 2);
}

const NEEDLES = ['#081c12', '#0e2c1b', '#163f27', '#215535', '#336f45', '#578f5c'];

/** A twig of pine: a stem and its needles, combed forward. `shade` 0 is the dark inside, 1 the tips in the light. */
export function twig(c: C2, rnd: () => number, x: number, y: number, angle: number, long: number, needle: number, shade: number) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  c.strokeStyle = NEEDLES[Math.max(0, Math.min(NEEDLES.length - 1, Math.round(shade * (NEEDLES.length - 1) + (rnd() - 0.5) * 1.4)))];
  c.beginPath();
  const n = Math.max(3, Math.round(long / Math.max(1.6, needle * 0.27)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const [px, py] = [x + cos * long * u, y + sin * long * u];
    const l = needle * (1 - 0.45 * u) * (0.8 + 0.4 * rnd());
    for (const side of [-1, 1]) {
      const a = angle + side * (0.95 - 0.5 * u + (rnd() - 0.5) * 0.3);
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
  }
  c.stroke();
}

/** The glass of a bulb, hanging from 0,0. `r` is half its width. */
function bulbPath(c: C2, r: number) {
  c.beginPath();
  c.moveTo(0, r * 0.3);
  c.bezierCurveTo(r * 0.75, r * 0.35, r, r * 0.95, r, r * 1.5);
  c.bezierCurveTo(r, r * 2.3, r * 0.42, r * 2.95, 0, r * 3.55);
  c.bezierCurveTo(-r * 0.42, r * 2.95, -r, r * 2.3, -r, r * 1.5);
  c.bezierCurveTo(-r, r * 0.95, -r * 0.75, r * 0.35, 0, r * 0.3);
}

/** A bulb, off or lit. Its socket is at the middle of the top edge of a box 3r by 5r, one r down. */
export function bulb(colour: RGB, r: number, k: number, lit: boolean): HTMLCanvasElement {
  return plate(r * 3, r * 5, k, (c) => {
    c.translate(r * 1.5, r);
    bulbPath(c, r);
    const g = lit ? c.createRadialGradient(0, r * 1.5, 0, 0, r * 1.7, r * 2.1) : c.createLinearGradient(-r, 0, r, 0);
    if (lit) {
      g.addColorStop(0, rgba(to(colour, WHITE, 0.92)));
      g.addColorStop(0.3, rgba(to(colour, WHITE, 0.55)));
      g.addColorStop(0.65, rgba(colour));
      g.addColorStop(1, rgba(to(colour, NIGHT, 0.18)));
    } else {
      g.addColorStop(0, rgba(to(colour, NIGHT, 0.72)));
      g.addColorStop(0.4, rgba(to(colour, NIGHT, 0.35)));
      g.addColorStop(1, rgba(to(colour, NIGHT, 0.8)));
    }
    c.fillStyle = g;
    c.fill();
    // the shine on the glass
    c.fillStyle = `rgba(255,255,255,${lit ? 0.75 : 0.5})`;
    c.beginPath();
    c.ellipse(-r * 0.42, r * 1.25, r * 0.13, r * 0.42, 0.22, 0, 7);
    c.fill();
    const s = c.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
    s.addColorStop(0, '#0c2117');
    s.addColorStop(0.4, '#35604a');
    s.addColorStop(1, '#081710');
    c.fillStyle = s;
    c.beginPath();
    c.roundRect(-r * 0.5, -r * 0.55, r, r * 1.05, r * 0.16);
    c.fill();
  });
}

/** A glass ball of radius r, its cap up. Some have the pressed dish of the old ones. The box is 2.4r by 2.8r and the ball ends at its foot. */
export function ball(colour: RGB, r: number, k: number, dish: boolean): HTMLCanvasElement {
  return plate(r * 2.4, r * 2.8, k, (c) => {
    c.translate(r * 1.2, r * 1.7);
    c.fillStyle = '#c79a45';
    c.beginPath();
    c.roundRect(-r * 0.24, -r * 1.24, r * 0.48, r * 0.36, r * 0.07);
    c.fill();
    c.strokeStyle = '#e8c67c';
    c.lineWidth = Math.max(0.8, r * 0.08);
    c.beginPath();
    c.arc(0, -r * 1.36, r * 0.15, 0, 7);
    c.stroke();
    const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.02);
    g.addColorStop(0, rgba(to(colour, WHITE, 0.62)));
    g.addColorStop(0.28, rgba(to(colour, WHITE, 0.12)));
    g.addColorStop(0.68, rgba(to(colour, NIGHT, 0.36)));
    g.addColorStop(0.92, rgba(to(colour, NIGHT, 0.74)));
    g.addColorStop(1, rgba(to(colour, NIGHT, 0.45)));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fill();
    c.save();
    c.clip();
    if (dish) {
      const rings: [number, RGB][] = [[0.62, to(colour, NIGHT, 0.6)], [0.54, to(WARM, colour, 0.15)], [0.38, to(WARM, NIGHT, 0.35)], [0.26, to(WARM, WHITE, 0.35)], [0.12, to(colour, NIGHT, 0.25)]];
      for (const [size, tone] of rings) {
        c.fillStyle = rgba(tone);
        c.beginPath();
        c.ellipse(r * 0.06, r * 0.08, r * size, r * size * 0.97, 0, 0, 7);
        c.fill();
      }
    } else {
      c.strokeStyle = rgba(to(WARM, colour, 0.1), 0.75);
      c.lineWidth = r * 0.09;
      for (const y of [0.12, 0.36]) {
        c.beginPath();
        c.ellipse(0, r * (y - 0.24), r * 1.02, r * 0.3, 0, 0.1, Math.PI - 0.1);
        c.stroke();
      }
    }
    c.restore();
    // a window in the glass, and the light that comes round from below
    c.fillStyle = 'rgba(255,255,255,0.82)';
    c.beginPath();
    c.ellipse(-r * 0.46, -r * 0.5, r * 0.2, r * 0.11, -0.75, 0, 7);
    c.fill();
    c.strokeStyle = rgba(to(colour, WHITE, 0.45), 0.6);
    c.lineWidth = r * 0.08;
    c.beginPath();
    c.arc(0, 0, r * 0.9, 0.5, 1.5);
    c.stroke();
  });
}
