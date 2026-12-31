'use client';

/*
 * The forest on the horizon of the footer: snow over the edge of the planet,
 * pines near and far, some of them dressed with lights that shine on the snow,
 * and a cabin with somebody home. Where the snow goes is where Horizon
 * (Marks.tsx) draws the edge.
 */
import { useRef } from 'react';
import { AMBER, dice, glow, LAMPS, plate, rgba, stamp, to, twig, WARM, WHITE, type C2, type RGB } from './xmas-art';
import { useScene, type Scene } from './useScene';

/** Where each stands along the horizon (0 to 1), how tall it is and its lights: all the colours, or only warm ones. */
type Tree = readonly [x: number, tall: number, lights?: 'all' | 'warm'];
const NEAR: Tree[] = [
  [0.022, 0.72],
  [0.062, 1, 'all'],
  [0.104, 0.66],
  [0.142, 0.84, 'warm'],
  [0.186, 0.5],
  [0.232, 0.62, 'all'],
  [0.7, 0.5, 'warm'],
  [0.742, 0.68],
  [0.79, 0.92, 'all'],
  [0.832, 0.6],
  [0.874, 0.8, 'warm'],
  [0.918, 1, 'all'],
  [0.968, 0.74],
];
/** A phone has room for these. */
const FEW: Tree[] = [
  [0.05, 0.7],
  [0.16, 1, 'all'],
  [0.285, 0.62, 'warm'],
  [0.7, 0.64],
  [0.815, 0.96, 'all'],
  [0.94, 0.72, 'warm'],
];
const WIDE = 0.62;

/** A pine as tall as `h`, its foot in the middle of the lower edge, with snow on its boughs. */
function pine(h: number, k: number, seed: number, far: boolean) {
  const rnd = dice(seed);
  const w = h * WIDE;
  return plate(w, h, k, (c) => {
    c.translate(w / 2, 0);
    c.lineCap = 'round';
    c.fillStyle = '#2a1a12';
    c.fillRect(-h * 0.022, h * 0.88, h * 0.044, h * 0.12);
    const tiers = 8;
    c.lineWidth = Math.max(0.7, h * 0.0085);
    for (let n = tiers; n >= 0; n--) {
      const u = n / tiers;
      const y = h * (0.07 + 0.77 * u);
      const half = w * 0.45 * (0.1 + 0.9 * u ** 0.92);
      const boughs = Math.round(7 + 13 * u);
      for (let i = 0; i < boughs; i++) {
        const side = ((i + 0.5) / boughs) * 2 - 1 + (rnd() - 0.5) * 0.1;
        const long = half * (0.5 + 0.5 * Math.abs(side)) * (0.85 + 0.3 * rnd());
        const angle = Math.PI / 2 - side * 1.12;
        // the light comes from the left
        twig(c, rnd, side * half * 0.32, y - h * 0.03, angle, Math.min(long, h * 0.17 + half * 0.35), h * 0.05, far ? 0.12 : 0.24 + 0.36 * rnd() - side * 0.16);
      }
      if (far) continue;
      c.save();
      c.strokeStyle = 'rgba(232,243,248,0.8)';
      c.lineWidth = Math.max(0.9, h * 0.013);
      c.beginPath();
      for (let i = 0; i < 3 + 5 * u; i++) {
        const side = rnd() * 2 - 1;
        const x = side * half * 0.86;
        const at = y + h * (0.035 + 0.045 * (1 - Math.abs(side)));
        c.moveTo(x, at);
        c.lineTo(x + side * h * 0.03, at + h * 0.013);
      }
      c.stroke();
      c.restore();
    }
  });
}

/** The cabin, its door on the lower edge; as wide as it is tall. */
function cabin(h: number, k: number) {
  return plate(h, h, k, (c) => {
    c.scale(h / 100, h / 100);
    c.fillStyle = '#7a3a28';
    c.fillRect(66, 16, 11, 30);
    c.fillStyle = '#e9f1f5';
    c.fillRect(64, 13, 15, 6);
    c.fillStyle = '#4a2b1c';
    c.beginPath();
    c.moveTo(14, 100);
    c.lineTo(14, 58);
    c.lineTo(50, 27);
    c.lineTo(86, 58);
    c.lineTo(86, 100);
    c.fill();
    c.strokeStyle = 'rgba(20,10,6,0.55)';
    c.lineWidth = 1.6;
    c.beginPath();
    for (let y = 62; y < 100; y += 8) {
      c.moveTo(14, y);
      c.lineTo(86, y);
    }
    c.stroke();
    const lit = c.createLinearGradient(0, 62, 0, 86);
    lit.addColorStop(0, '#fff0c0');
    lit.addColorStop(1, '#ffb347');
    c.fillStyle = lit;
    for (const x of [21, 62]) c.fillRect(x, 65, 17, 17);
    c.fillStyle = '#7d1f1a';
    c.fillRect(43, 68, 14, 32);
    c.strokeStyle = '#2b1a13';
    c.lineWidth = 2;
    c.beginPath();
    for (const x of [21, 62]) {
      c.moveTo(x + 8.5, 65);
      c.lineTo(x + 8.5, 82);
      c.moveTo(x, 73.5);
      c.lineTo(x + 17, 73.5);
    }
    c.stroke();
    // snow on the roof
    const snow = c.createLinearGradient(0, 18, 0, 64);
    snow.addColorStop(0, '#f6fafc');
    snow.addColorStop(1, '#b9cbd8');
    c.fillStyle = snow;
    c.beginPath();
    c.moveTo(50, 17);
    c.quadraticCurveTo(54, 17, 58, 22);
    c.lineTo(95, 55);
    c.quadraticCurveTo(98, 62, 91, 63);
    c.quadraticCurveTo(86, 64, 82, 59);
    c.lineTo(50, 33);
    c.lineTo(18, 59);
    c.quadraticCurveTo(14, 64, 9, 63);
    c.quadraticCurveTo(2, 62, 5, 55);
    c.lineTo(42, 22);
    c.quadraticCurveTo(46, 17, 50, 17);
    c.fill();
  });
}

function forest(w: number, h: number, k: number, el: HTMLElement): Scene {
  // its measures in retro.css: the edge rises as much as Horizon is tall, and the rest is 1.7 pines, 0.35 of them below the edge
  const rise = el.parentElement?.querySelector<HTMLElement>('.mk-horizon')?.clientHeight ?? 0;
  const tall = (h - rise) / 1.7;
  const foot = tall * 0.35;
  const rnd = dice(1225);
  const base = h - foot;
  /** The edge of the planet, as Horizon draws it. */
  const edge = (u: number) => base - rise * (220 / 60) * u * (1 - u);
  const drift = (x: number) => (Math.sin(x * 0.011 + 1) + 0.6 * Math.sin(x * 0.027 + 4)) * tall * 0.018;
  const small = w < 700;

  const ground = plate(w, h, k, (c) => {
    // far pines, a dark row lost in the night
    const n = Math.round(w / (tall * 0.3));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.2 + 0.6 * rnd()) / n;
      const size = tall * (0.2 + 0.2 * rnd() + 0.26 * Math.abs(u * 2 - 1) ** 1.5);
      c.globalAlpha = 0.5 + 0.3 * rnd();
      c.drawImage(pine(size, k, i + 90, true), u * w - (size * WIDE) / 2, edge(u) - size + 3, size * WIDE, size);
    }
    c.globalAlpha = 1;
    // the snow, column by column: bright on the edge and lost in the black of the footer
    for (let x = 0; x < w; x += 2) {
      const u = x / w;
      const y = edge(u) - tall * 0.03 + drift(x);
      const deep = tall * (0.24 + 0.75 * u * (1 - u)) + 2 * drift(x * 1.7 + 90);
      const g = c.createLinearGradient(0, y, 0, y + deep);
      g.addColorStop(0, '#f2f8fb');
      g.addColorStop(0.12, 'rgba(206,222,234,0.96)');
      g.addColorStop(0.45, 'rgba(126,152,176,0.6)');
      g.addColorStop(1, 'rgba(70,96,122,0)');
      c.fillStyle = g;
      c.fillRect(x, y, 2, deep);
    }
    // and it sparkles
    c.fillStyle = '#fff';
    for (let i = 0; i < w / 5; i++) {
      const u = rnd();
      c.globalAlpha = 0.25 + 0.6 * rnd();
      c.fillRect(u * w, edge(u) + tall * 0.2 * rnd() ** 1.5, 1.2, 1.2);
    }
  });

  const warm: RGB[] = [WARM, AMBER];
  const halo = new Map([...LAMPS, WARM].map((l) => [l, glow(l)]));
  const trees = (small ? FEW : NEAR).map(([u, size, lights], i) => {
    const th = tall * size;
    const [x, y] = [u * w, edge(u) + 3];
    const own = lights === 'all' ? LAMPS : warm;
    const dots: { x: number; y: number; colour: RGB; phase: number; pace: number }[] = [];
    if (lights) {
      const turns = 5;
      for (let r = 0; r < turns; r++) {
        const v = 0.24 + (0.58 * r) / (turns - 1);
        const half = th * WIDE * 0.4 * v;
        const n = 2 + r;
        for (let j = 0; j < n; j++) {
          const p = (j + 0.5) / n;
          // each turn of the string falls to one side
          dots.push({ x: x + (p * 2 - 1) * half, y: y - th + th * (v + 0.05 * Math.sin(p * Math.PI) + 0.05 * p), colour: own[(j + r * 2) % own.length], phase: rnd() * 6.3, pace: 0.6 + rnd() * 0.9 });
        }
      }
    }
    return { x, y, th, img: pine(th, k, i + 7, false), dots, lights };
  });
  const home = { size: tall * (small ? 0.4 : 0.42), u: small ? 0.5 : 0.34 };
  const [hx, hy] = [home.u * w, edge(home.u) + 3];
  const house = cabin(home.size, k);
  const puff = glow([176, 188, 200]);
  const dot = Math.max(1.3, tall * 0.0165);

  return {
    draw(c: C2, t, _dt, still) {
      c.drawImage(ground, 0, 0, w, h);
      // what the lights leave on the snow, and only on it
      c.globalCompositeOperation = 'source-atop';
      for (const tree of trees) {
        if (!tree.lights) continue;
        const tone = tree.lights === 'warm' ? AMBER : LAMPS[still ? 2 : Math.floor(t / 5 + tree.x) % LAMPS.length];
        const beat = still ? 1 : Math.sin(((t / 5 + tree.x) % 1) * Math.PI) ** 0.5;
        stamp(c, halo.get(tone)!, tree.x, tree.y + tree.th * 0.05, tree.th * 0.8, tree.lights === 'warm' ? 0.8 : 0.85 * beat, tree.th * 0.28);
      }
      const fire = still ? 1 : 0.9 + 0.06 * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 11.7);
      stamp(c, halo.get(WARM)!, hx, hy + home.size * 0.12, home.size * 1.5, fire, home.size * 0.5);
      c.globalCompositeOperation = 'source-over';

      // smoke
      for (let i = 0; i < 5; i++) {
        const u = ((still ? 0.3 : t * 0.09) + i / 5) % 1;
        stamp(c, puff, hx + home.size * (0.22 + 0.5 * u * u + 0.05 * Math.sin(t + i * 2)), hy - home.size * (0.9 + 1.15 * u), home.size * (0.2 + 0.5 * u), 0.8 * (1 - u) * Math.min(1, u * 6));
      }
      c.globalAlpha = 1;
      c.drawImage(house, hx - home.size / 2, hy - home.size, home.size, home.size);
      for (const tree of trees) c.drawImage(tree.img, tree.x - (tree.th * WIDE) / 2, tree.y - tree.th, tree.th * WIDE, tree.th);

      c.globalCompositeOperation = 'lighter';
      for (const x of [-0.205, 0.205]) stamp(c, halo.get(WARM)!, hx + home.size * x, hy - home.size * 0.265, home.size * 0.55, 0.75 * fire);
      for (const tree of trees) {
        if (!tree.lights) continue;
        for (const d of tree.dots) {
          const level = still ? 0.95 : 0.25 + 0.75 * Math.min(1, Math.max(0, 0.75 + Math.sin(t * d.pace + d.phase)));
          stamp(c, halo.get(d.colour)!, d.x, d.y, dot * 9, level);
          c.globalAlpha = level;
          c.fillStyle = rgba(to(d.colour, WHITE, 0.32));
          c.beginPath();
          c.arc(d.x, d.y, dot, 0, 7);
          c.fill();
        }
        // a lamp at the top
        const beat = still ? 1 : 0.85 + 0.15 * Math.sin(t * 1.3 + tree.x);
        stamp(c, halo.get(WARM)!, tree.x, tree.y - tree.th * 0.955, tree.th * 0.26, beat);
      }
      // over the glow, so that it is seen on paper too
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      for (const tree of trees) {
        if (!tree.lights) continue;
        for (const [tone, r] of [['#ffbe45', 1.7], ['#fff0c4', 1]] as const) {
          c.fillStyle = tone;
          c.beginPath();
          c.arc(tree.x, tree.y - tree.th * 0.955, dot * r, 0, 7);
          c.fill();
        }
      }
    },
  };
}

export function Forest() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, (w, h, k) => forest(w, h, k, canvas.current!));
  return <canvas ref={canvas} className="forest" aria-hidden="true" />;
}
