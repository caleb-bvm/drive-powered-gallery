'use client';

/*
 * The winter night at the foot of every public page: hills, trees with their
 * lights, a few houses with somebody home, a snowman, and a van that brings a tree
 * home. All of it is cut from Material shapes. What doesn't move is painted once.
 */
import { useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { useScene, type Scene } from './useScene';
import { addShape, BLUE, CREAM, dice, fillShape, FLAKES, glow, GOLD, GREEN, LAMPS, lamp, NIGHT, PINK, plate, RED, rgba, stamp, to, WARM, warmTo, WHITE, type C2, type RGB } from './art';
import { dressed } from './where';
import './christmas.css';

const SNOW: RGB = [236, 244, 255];
const SHADE: RGB = [168, 192, 232];
const SKY: RGB[] = [[18, 20, 62], [40, 44, 112], [92, 82, 158], [206, 132, 158]];
const ICE: RGB[] = [[62, 76, 148], [112, 132, 198]];

type Kind = 'pine' | 'discs' | 'cone';
/** Where each stands (0 to 1 of the width), how tall it is, and whether it has lights. */
type Tree = readonly [u: number, tall: number, kind: Kind, lights?: 'all' | 'warm'];
const MANY: Tree[] = [
  [0.03, 0.5, 'discs'],
  [0.075, 0.72, 'pine', 'all'],
  [0.128, 0.46, 'cone', 'warm'],
  [0.17, 0.56, 'pine'],
  [0.345, 0.42, 'discs', 'warm'],
  [0.385, 0.62, 'pine', 'all'],
  [0.6, 0.5, 'cone'],
  [0.645, 0.72, 'discs', 'all'],
  [0.69, 0.48, 'pine', 'warm'],
  [0.85, 0.52, 'cone', 'all'],
  [0.9, 0.74, 'pine', 'warm'],
  [0.945, 0.5, 'discs'],
  [0.985, 0.6, 'pine', 'all'],
];
/** A phone has room for these. */
const FEW: Tree[] = [
  [0.07, 0.58, 'pine'],
  [0.2, 0.74, 'discs', 'all'],
  [0.63, 0.5, 'cone', 'warm'],
  [0.79, 0.78, 'pine', 'all'],
  [0.95, 0.54, 'discs', 'warm'],
];
const WIDE: Record<Kind, number> = { pine: 0.68, discs: 0.62, cone: 0.4 };

/** A tree as tall as `h`, its foot on the lower edge. */
function tree(kind: Kind, h: number, k: number) {
  const w = h * WIDE[kind];
  return plate(w, h, k, (c) => {
    c.translate(w / 2, 0);
    c.fillStyle = 'rgb(104,58,44)';
    c.beginPath();
    c.roundRect(-h * 0.035, h * 0.84, h * 0.07, h * 0.18, h * 0.02);
    c.fill();
    const green = (u: number) => rgba(u < 0.5 ? to(GREEN, NIGHT, 0.42 - u * 0.84) : to(GREEN, [120, 214, 128], (u - 0.5) * 0.7));
    if (kind === 'cone') {
      const [x, y, long] = [0, h * 0.475, h * 0.86];
      const how = { sx: (w * 0.94) / long };
      fillShape(c, green(0.55), 'arch', x, y, long, how);
      c.save();
      c.clip();
      // garlands of snow across it, each a wave
      for (let n = 0; n < 4; n++) {
        const at = h * (0.24 + n * 0.19);
        c.strokeStyle = rgba(n % 2 ? SNOW : to(GREEN, [120, 214, 128], 0.55));
        c.lineWidth = h * 0.045;
        c.beginPath();
        for (let px = -w; px <= w; px += 2) c.lineTo(px, at + px * 0.16 + Math.sin((px / w) * 15 + n) * h * 0.014);
        c.stroke();
      }
      c.restore();
      c.fillStyle = rgba(SNOW);
      c.beginPath();
      c.ellipse(0, h * 0.075, w * 0.24, h * 0.05, 0, 0, 7);
      c.fill();
      return;
    }
    const tiers = kind === 'discs' ? 5 : 4;
    for (let n = tiers - 1; n >= 0; n--) {
      const u = n / (tiers - 1);
      const tone = green(0.25 + 0.6 * (1 - u));
      if (kind === 'discs') {
        const size = w * (0.34 + 0.64 * u);
        const y = h * (0.1 + 0.67 * u);
        const how = { sy: 0.56, turn: n * 0.3 };
        fillShape(c, rgba(to(GREEN, NIGHT, 0.55)), 'cookie9', 0, y + h * 0.022, size, how);
        fillShape(c, tone, 'cookie9', 0, y, size, how);
        fillShape(c, rgba(SNOW), 'clover8', -size * 0.06, y - size * 0.14, size * 0.56, { sy: 0.36, turn: n });
        continue;
      }
      // a skirt with scalloped edge, and snow on its shoulders
      const [y0, y1] = [h * (0.045 + 0.16 * n), h * (0.34 + 0.18 * n)];
      const half = w * (0.25 + 0.245 * u);
      const skirt = (foot: number, wide: number, bumps: number) => {
        c.beginPath();
        c.moveTo(-w * 0.03, y0);
        c.quadraticCurveTo(0, y0 - h * 0.03, w * 0.03, y0);
        c.quadraticCurveTo(wide * 0.45, y0 + (foot - y0) * 0.62, wide, foot - h * 0.03);
        const step = (wide * 2) / bumps;
        for (let i = 0; i < bumps; i++) c.arc(wide - step * (i + 0.5), foot - h * 0.03, step / 2, 0, Math.PI);
        c.quadraticCurveTo(-wide * 0.45, y0 + (foot - y0) * 0.62, -w * 0.03, y0);
        c.fill();
      };
      c.fillStyle = rgba(to(GREEN, NIGHT, 0.55));
      skirt(y1 + h * 0.016, half, 4 + n);
      c.fillStyle = tone;
      skirt(y1, half, 4 + n);
      c.fillStyle = rgba(SNOW);
      skirt(y0 + (y1 - y0) * (n ? 0.5 : 0.56), half * (n ? 0.44 : 0.5), 3);
    }
  });
}

interface House { u: number; size: number; wall: RGB; roof: RGB; door: RGB }
const HOMES: House[] = [
  { u: 0.235, size: 0.36, wall: RED, roof: [92, 34, 60], door: GOLD },
  { u: 0.295, size: 0.28, wall: [26, 142, 140], roof: [28, 52, 96], door: CREAM },
  { u: 0.755, size: 0.34, wall: GOLD, roof: [150, 52, 52], door: [26, 122, 120] },
];
const HOME: House[] = [{ u: 0.42, size: 0.4, wall: RED, roof: [92, 34, 60], door: GOLD }];

/** A house, as wide as tall, its door on the lower edge: an arch for the door and one for each window. */
function house({ wall, door }: House, h: number, k: number) {
  return plate(h, h, k, (c) => {
    c.scale(h / 100, h / 100);
    c.fillStyle = rgba(to(wall, NIGHT, 0.35));
    c.beginPath();
    c.roundRect(66, 10, 12, 34, 3);
    c.fill();
    c.fillStyle = rgba(SNOW);
    c.beginPath();
    c.roundRect(63, 6, 18, 9, 4.5);
    c.fill();
    c.fillStyle = rgba(wall);
    c.beginPath();
    c.roundRect(14, 40, 72, 64, 8);
    c.fill();
    c.fillStyle = rgba(to(wall, NIGHT, 0.2));
    c.fillRect(14, 88, 72, 12);
    for (const x of [30, 70]) {
      fillShape(c, rgba(CREAM), 'arch', x, 71, 21);
      fillShape(c, rgba([255, 214, 120]), 'arch', x, 71, 16);
      c.fillStyle = rgba(CREAM);
      c.fillRect(x - 0.9, 63, 1.8, 16);
      c.fillRect(x - 8, 71, 16, 1.8);
    }
    fillShape(c, rgba(door), 'arch', 50, 87, 30, { sx: 0.62 });
    // a wreath on it
    fillShape(c, rgba(GREEN), 'cookie9', 50, 82, 9.5);
    fillShape(c, rgba(door), 'circle', 50, 82, 3.8);
    fillShape(c, rgba(RED), 'heart', 50, 86.2, 4);
    // the roof, under so much snow that it ends in drops
    c.fillStyle = rgba(SHADE);
    c.beginPath();
    roof(c, 2.5);
    c.fill();
    c.fillStyle = rgba(SNOW);
    c.beginPath();
    roof(c, 0);
    c.fill();
  });
}
function roof(c: C2, low: number) {
  c.moveTo(42, 19 + low);
  c.quadraticCurveTo(50, 12 + low, 58, 19 + low);
  c.lineTo(94, 46 + low);
  c.arc(91, 51 + low, 6, -0.9, Math.PI * 0.8);
  const step = 11;
  for (let i = 0; i < 7; i++) c.arc(82.5 - i * step, 50 + low, step / 2, 0, Math.PI);
  c.arc(9, 51 + low, 6, Math.PI * 0.2, Math.PI + 0.9);
  c.closePath();
}

function snowman(h: number, k: number) {
  return plate(h, h, k, (c) => {
    c.scale(h / 100, h / 100);
    fillShape(c, rgba(SHADE), 'cookie12', 50, 75, 54);
    fillShape(c, rgba(SNOW), 'cookie12', 49, 73, 52);
    fillShape(c, rgba(SNOW), 'circle', 50, 36, 34);
    c.strokeStyle = 'rgb(104,58,44)';
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    for (const d of ['M26 66 10 52', 'M74 66 90 50']) {
      const [x, y, px, py] = d.slice(1).split(' ').map(Number);
      c.moveTo(x, y);
      c.lineTo(px, py);
    }
    c.stroke();
    c.fillStyle = 'rgb(38,34,58)';
    for (const [x, y, r] of [[44, 33, 2.1], [56, 33, 2.1], [50, 66, 2.3], [50, 76, 2.3]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    c.fillStyle = 'rgb(255,138,46)';
    c.beginPath();
    c.roundRect(50, 36.5, 15, 4.6, 2.3);
    c.fill();
    c.fillStyle = rgba(RED);
    c.beginPath();
    c.roundRect(33, 47, 34, 8, 4);
    c.roundRect(57, 49, 8, 21, 4);
    c.fill();
    c.fillStyle = rgba(BLUE);
    c.beginPath();
    c.roundRect(31, 17, 38, 7, 3.5);
    c.roundRect(37, 3, 26, 18, 6);
    c.fill();
    c.fillStyle = rgba(GOLD);
    c.fillRect(37, 14, 26, 4);
  });
}

/** The van, 1.7 times as long as tall, without its wheels: a tree on its roof and the lights inside on. */
const LONG = 1.7;
function van(h: number, k: number) {
  const pine = tree('pine', 92, k * (h / 100));
  return plate(h * LONG, h, k, (c) => {
    c.scale(h / 100, h / 100);
    c.save();
    c.translate(28, 20);
    c.rotate(-Math.PI / 2);
    c.drawImage(pine, -24, 0, 92 * WIDE.pine * 0.62, 104);
    c.restore();
    c.fillStyle = rgba(to(RED, NIGHT, 0.35));
    c.fillRect(44, 32, 82, 3);
    c.fillStyle = rgba(CREAM);
    c.beginPath();
    c.roundRect(8, 34, 154, 54, [24, 30, 12, 12]);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = rgba([22, 138, 128]);
    c.beginPath();
    c.moveTo(0, 62);
    c.lineTo(132, 62);
    c.quadraticCurveTo(150, 62, 166, 74);
    c.lineTo(166, 90);
    c.lineTo(0, 90);
    c.fill();
    c.restore();
    c.fillStyle = rgba([255, 220, 140]);
    for (const x of [19, 50, 81]) {
      c.beginPath();
      c.roundRect(x, 41, 26, 16, 6);
      c.fill();
    }
    c.beginPath();
    c.roundRect(113, 41, 38, 16, [6, 16, 6, 6]);
    c.fill();
    c.fillStyle = rgba(SHADE);
    c.beginPath();
    c.roundRect(4, 82, 162, 6, 3);
    c.fill();
    fillShape(c, warmTo(0.6), 'circle', 155, 72, 10);
    fillShape(c, rgba(RED), 'circle', 11, 70, 7);
  });
}

function winter(w: number, h: number, k: number): Scene {
  const rnd = dice(1225);
  const small = w < 700;
  const wave = (x: number, a: number, b: number) => Math.sin((x / h) * a + b);
  const far = (x: number) => h * (0.6 + 0.05 * wave(x, 1.5, 0.4) + 0.025 * wave(x, 3.7, 2));
  const mid = (x: number) => h * (0.7 + 0.04 * wave(x, 1.9, 2.6) + 0.015 * wave(x, 5.1, 1));
  const land = (x: number) => h * (0.79 + 0.018 * wave(x, 2.3, 4.2) + 0.01 * wave(x, 5.9, 0));
  const road = h * 0.945;
  const hill = (c: C2, edge: (x: number) => number, from: RGB, into: RGB) => {
    const g = c.createLinearGradient(0, h * 0.55, 0, h);
    g.addColorStop(0, rgba(from));
    g.addColorStop(1, rgba(into));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, edge(x));
    c.lineTo(w, h);
    c.fill();
  };

  const moon = { x: w * (small ? 0.44 : 0.5), y: h * (small ? 0.25 : 0.27), r: h * (small ? 0.12 : 0.14) };
  const back = plate(w, h, k, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h * 0.72);
    SKY.forEach((tone, i) => g.addColorStop([0, 0.42, 0.76, 1][i], rgba(tone)));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const front = plate(w, h, k, (c) => {
    hill(c, far, ICE[0], ICE[1]);
    // the woods far away, a tone of the night
    for (let x = -h * 0.05; x < w + h * 0.1; x += h * (0.05 + 0.05 * rnd())) {
      const size = h * (0.1 + 0.11 * rnd());
      const y = mid(x) + h * 0.015;
      fillShape(c, rgba(to([44, 62, 128], [70, 96, 166], rnd())), rnd() < 0.6 ? 'arch' : 'pill', x, y - size * 0.46, size, { sx: 0.5 });
    }
    hill(c, mid, [136, 158, 216], [178, 200, 238]);
    hill(c, land, SNOW, [196, 214, 244]);
    // the road, and the bank in front of it
    c.fillStyle = rgba(to(SHADE, WHITE, 0.12));
    c.beginPath();
    c.moveTo(0, road - h * 0.035);
    for (let x = 0; x <= w; x += 6) c.lineTo(x, road - h * 0.035 + h * 0.004 * wave(x, 9, 0));
    c.lineTo(w, road + h * 0.02);
    c.lineTo(0, road + h * 0.02);
    c.fill();
  });
  // it darkens to its foot, so that the card has an edge on a white page
  const bank = plate(w, h * 0.1, k, (c) => {
    const g = c.createLinearGradient(0, h * 0.03, 0, h * 0.1);
    g.addColorStop(0, rgba(WHITE));
    g.addColorStop(1, rgba(to(SHADE, WHITE, 0.25)));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, h * 0.1);
    for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, h * (0.045 + 0.014 * wave(x, 3.1, 1) + 0.008 * wave(x, 8, 3)));
    c.lineTo(w, h * 0.1);
    c.fill();
  });

  const halo = new Map([...LAMPS, WARM].map((l) => [l, glow(l)]));
  const trees = (small ? FEW : MANY).map(([u, tall, kind, lights], i) => {
    const th = h * tall;
    const x = u * w;
    const y = land(x) + h * 0.012;
    const wide = th * WIDE[kind];
    const dots: { x: number; y: number; n: number; phase: number; pace: number }[] = [];
    if (lights) {
      const turns = 4;
      for (let r = 0; r < turns; r++) {
        const v = 0.27 + (0.5 * r) / (turns - 1);
        const half = wide * 0.43 * (kind === 'cone' ? 0.86 : 0.25 + 0.75 * v);
        const n = 2 + r + (kind === 'cone' ? 0 : 1);
        for (let j = 0; j < n; j++) {
          const p = (j + 0.5) / n;
          // each turn of the string hangs, and falls to one side
          dots.push({ x: x + (p * 2 - 1) * half, y: y - th + th * (v + 0.045 * Math.sin(p * Math.PI) + 0.05 * p), n: lights === 'all' ? (j + r * 2) % LAMPS.length : 1, phase: rnd() * 6.3, pace: 0.6 + rnd() * 0.9 });
        }
      }
    }
    return { x, y, th, wide, img: tree(kind, th, k), dots, lights, i };
  });
  const homes = (small ? HOME : HOMES).map((o) => {
    const size = h * o.size;
    const x = o.u * w;
    return { x, y: land(x) + h * 0.02, size, img: house(o, size, k) };
  });
  const man = { x: w * (small ? 0.535 : 0.545), size: h * 0.2 };
  const frosty = snowman(man.size, k);
  const ride = { h: h * (small ? 0.24 : 0.23) };
  const car = van(ride.h, k);
  const dot = Math.max(5, h * 0.021);
  const flakes = Array.from({ length: Math.round(Math.min(70, 16 + w / 32)) }, (_, i) => {
    const z = rnd();
    return { x: rnd() * w, y: rnd() * h, z, size: h * (0.01 + 0.026 * z * z), id: FLAKES[i % FLAKES.length], phase: rnd() * 6.3 };
  });
  const puff = (c: C2, x: number, y: number, size: number, turn: number, a: number) => {
    c.globalAlpha = a;
    fillShape(c, 'rgb(214,214,240)', 'clover8', x, y, size, { turn });
    c.globalAlpha = 1;
  };

  return {
    draw(c: C2, t, _dt, still) {
      c.drawImage(back, 0, 0, w, h);
      // the moon, with its light in shapes that turn
      for (const [id, size, a, by] of [['cookie12', 5.2, 0.07, 0.05], ['cookie9', 3.6, 0.1, -0.07]] as const) {
        c.globalAlpha = a;
        fillShape(c, rgba(CREAM), id, moon.x, moon.y, moon.r * size, { turn: t * by });
      }
      c.globalAlpha = 1;
      fillShape(c, rgba(CREAM), 'circle', moon.x, moon.y, moon.r * 2);
      for (const [x, y, r] of [[-0.3, -0.2, 0.5], [0.35, 0.3, 0.34], [0.3, -0.42, 0.22]]) fillShape(c, 'rgb(246,226,190)', 'cookie9', moon.x + x * moon.r, moon.y + y * moon.r, moon.r * r);
      c.drawImage(front, 0, 0, w, h);

      // what the lights leave on the snow
      const fire = still ? 1 : 0.92 + 0.05 * Math.sin(t * 5.1) + 0.03 * Math.sin(t * 11.7);
      for (const o of homes) stamp(c, halo.get(WARM)!, o.x, o.y + o.size * 0.06, o.size * 1.1, 0.95 * fire, o.size * 0.26);
      for (const o of trees) {
        if (!o.lights) continue;
        const tone = o.lights === 'warm' ? LAMPS[1] : LAMPS[still ? o.i % LAMPS.length : Math.floor(t / 5 + o.i * 0.4) % LAMPS.length];
        const beat = o.lights === 'warm' || still ? 1 : Math.sin(((t / 5 + o.i * 0.4) % 1) * Math.PI) ** 0.5;
        stamp(c, halo.get(tone)!, o.x, o.y + o.th * 0.03, o.th * 0.75, beat, o.th * 0.15);
      }
      c.globalAlpha = 1;

      for (const o of homes) {
        for (let i = 0; i < 4; i++) {
          const u = ((still ? 0.2 : t * 0.1) + i / 4) % 1;
          puff(c, o.x + o.size * (0.22 + 0.34 * u * u + 0.04 * Math.sin(t + i * 2)), o.y - o.size * (0.97 + 0.75 * u), o.size * (0.1 + 0.24 * u), t * 0.3 + i, 0.55 * (1 - u) * Math.min(1, u * 7));
        }
        c.drawImage(o.img, o.x - o.size / 2, o.y - o.size, o.size, o.size);
      }
      for (const o of trees) c.drawImage(o.img, o.x - o.wide / 2, o.y - o.th, o.wide, o.th);
      const sway = still ? 0 : 0.03 * Math.sin(t * 1.6);
      c.save();
      c.translate(man.x, land(man.x) + h * 0.06);
      c.rotate(sway);
      c.drawImage(frosty, -man.size / 2, -man.size, man.size, man.size);
      c.restore();

      c.globalCompositeOperation = 'lighter';
      for (const o of homes) for (const x of [-0.2, 0.2]) stamp(c, halo.get(WARM)!, o.x + o.size * x, o.y - o.size * 0.29, o.size * 0.42, 0.6 * fire);
      const level = (d: { phase: number; pace: number }) => (still ? 1 : 0.2 + 0.8 * Math.min(1, Math.max(0, 0.75 + Math.sin(t * d.pace + d.phase))));
      for (const o of trees) for (const d of o.dots) stamp(c, halo.get(LAMPS[d.n])!, d.x, d.y, dot * 3.2, level(d) * 0.9);
      for (const o of trees) if (o.lights) stamp(c, halo.get(WARM)!, o.x, o.y - o.th, o.th * 0.24, 0.9);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      for (const o of trees) {
        for (const [i, d] of o.dots.entries()) lamp(c, d.n, level(d), d.x, d.y, dot, i % 2 ? 'cookie6' : 'circle', { skip: 3 });
        // a heart at the top of the ones with every colour, a ball on the others
        if (o.lights) {
          const size = o.th * (o.lights === 'all' ? 0.115 : 0.08);
          fillShape(c, rgba(o.lights === 'all' ? PINK : GOLD), o.lights === 'all' ? 'heart' : 'circle', o.x, o.y - o.th * 0.985, size);
          fillShape(c, rgba(CREAM), o.lights === 'all' ? 'heart' : 'circle', o.x, o.y - o.th * 0.985, size * 0.5);
        }
      }

      // the van: one trip, and a while until the next
      const long = ride.h * LONG;
      const pace = h * 0.16;
      const trip = (w + long * 2.6) / pace + 5;
      const x = still ? w * 0.6 : ((t + (long * 0.2) / pace) % trip) * pace - long * 1.3;
      const hop = still ? 0 : Math.abs(Math.sin(t * 5.2)) * ride.h * 0.014;
      const y = road - ride.h - hop;
      const r = ride.h * 0.25;
      c.globalCompositeOperation = 'source-over';
      const beam = c.createLinearGradient(x + long * 0.92, 0, x + long * 1.75, 0);
      beam.addColorStop(0, rgba([255, 226, 150], 0.8));
      beam.addColorStop(1, rgba([255, 226, 150], 0));
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x + long * 0.92, y + ride.h * 0.7);
      c.lineTo(x + long * 1.75, y + ride.h * 0.52);
      c.lineTo(x + long * 1.75, road + h * 0.02);
      c.lineTo(x + long * 0.92, y + ride.h * 0.78);
      c.fill();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = 'rgba(70,84,140,0.35)';
      c.beginPath();
      c.ellipse(x + long / 2, road, long * 0.47, ride.h * 0.05, 0, 0, 7);
      c.fill();
      c.drawImage(car, x, y, long, ride.h);
      for (const at of [0.25, 0.76]) {
        const wheel = { x: x + long * at, y: road - r * 0.5 };
        fillShape(c, 'rgb(38,34,58)', 'circle', wheel.x, wheel.y, r);
        fillShape(c, rgba(CREAM), 'cookie6', wheel.x, wheel.y, r * 0.58, { turn: x / (r / 2) });
      }
      stamp(c, halo.get(WARM)!, x + long * 0.915, y + ride.h * 0.72, ride.h * 0.3, 1);
      c.globalAlpha = 1;
      c.drawImage(bank, 0, h * 0.9, w, h * 0.1 + 1);

      c.fillStyle = rgba(WHITE);
      for (const f of flakes) {
        const fall = (f.y + t * h * (0.035 + 0.07 * f.z)) % (h * 1.08);
        const px = (((f.x + Math.sin(t * 0.5 + f.phase) * h * 0.05) % w) + w) % w;
        c.globalAlpha = 0.35 + 0.6 * f.z;
        c.beginPath();
        addShape(c, f.id, px, fall - h * 0.04, f.size, { turn: f.phase + t * 0.5, skip: 3 });
        c.fill();
      }
      c.globalAlpha = 1;
    },
  };
}

export function Winter() {
  return dressed(usePathname()) ? <Scenery /> : null;
}

function Scenery() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, winter);
  return (
    <div className="x-winter" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
