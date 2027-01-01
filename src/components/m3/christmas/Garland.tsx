'use client';

/*
 * The garland of the app bar: leaves in swags, lights made of Material shapes and
 * ornaments. On phones it has a strip of its own under the bar, which goes away
 * with the page; from there up it fills what is free in the bar, between the name
 * and the language. Either way there is nothing under it. The lights come on one
 * after another and change of rhythm now and then, and with each rhythm they turn
 * into another shape, in a wave. The ornaments swing on their own.
 */
import { useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { useScene, type Scene } from './useScene';
import { BULBS, CREAM, dice, fillShape, glow, GOLD, GREEN, gust, lamp, LAMPS, NIGHT, ornament, ORNAMENTS, plate, RED, rgba, spring, stamp, to, WHITE, type C2 } from './art';
import { dressed } from './where';

/** Seconds each rhythm lasts. */
const TURN = 12;
/** What the canvas has of more below, for the light that falls out of it (christmas.css). */
const SPILL = 16;

function garland(w: number, h: number, k: number): Scene {
  const rnd = dice(24);
  const s = Math.min(1.1, Math.max(0.78, (h - SPILL) / 60));
  const inset = 15 * s;
  const swags = Math.max(1, Math.round((w - inset * 2) / (236 * s)));
  const span = (w - inset * 2) / swags;
  // the clovers it is tied with come whole
  const [top, sag] = [13.5 * s, Math.min(17 * s, span * 0.15)];
  const curve = (x: number) => {
    const u = Math.min(0.9999, Math.max(0, (x - inset) / span - Math.floor((x - inset) / span)));
    return { y: top + sag * 4 * u * (1 - u), slope: Math.atan((sag * 4 * (1 - 2 * u)) / span) };
  };

  const greens = [to(GREEN, NIGHT, 0.3), GREEN, to(GREEN, [150, 222, 120], 0.42)];
  const boughs = plate(w, h, k, (c) => {
    for (const [n, tone] of greens.entries()) {
      c.fillStyle = rgba(tone);
      for (let x = inset; x <= w - inset; x += (5.2 + n * 1.6) * s) {
        const { y, slope } = curve(x);
        const side = rnd() < 0.5 ? -1 : 1;
        const a = slope + side * (0.35 + rnd() * 0.6) + (rnd() < 0.5 ? 0 : Math.PI);
        const long = (7.5 + 3 * rnd()) * s * (1 - n * 0.1);
        c.beginPath();
        c.ellipse(x + Math.cos(a) * long * 0.6, y + Math.sin(a) * long * 0.6, long, long * 0.42, a, 0, 7);
        c.fill();
      }
    }
    for (let x = inset + 9 * s; x < w - inset; x += 21 * s) {
      const { y } = curve(x);
      fillShape(c, rgba(x % 2 < 1 ? RED : to(RED, WHITE, 0.16)), 'circle', x, y + (rnd() - 0.5) * 7 * s, 4.4 * s);
    }
  });
  // where it is tied: a red clover with a gold heart
  const tie = plate(28 * s, 28 * s, k, (c) => {
    fillShape(c, rgba(to(RED, NIGHT, 0.28)), 'clover4', 14 * s, 14.8 * s, 23 * s, { turn: 0.5 });
    fillShape(c, rgba(RED), 'clover4', 14 * s, 14 * s, 23 * s, { turn: 0.5 });
    fillShape(c, rgba(GOLD), 'cookie9', 14 * s, 14 * s, 8.5 * s);
    fillShape(c, rgba(CREAM), 'circle', 14 * s, 14 * s, 3.6 * s);
  });

  const room = h - SPILL - 3 * s;
  const hung = Array.from({ length: Math.max(0, swags * 2 - 1) }, (_, i) => {
    const low = i % 2 === 0;
    // one in the middle of each swag and one from each tie
    const x = inset + ((i + 1) / 2) * span;
    const y = low ? curve(x).y : top + 4 * s;
    const r = (low ? 9.5 : 12) * s;
    return { x, y, r, long: Math.max(r * 1.3, room - y - r * (low ? 1.1 : 1.3)), img: ornament((i * 2 + 1) % ORNAMENTS, r, k), phase: rnd() * 6.3 };
  });

  const halo = LAMPS.map((l) => glow(l));
  const each = Math.max(4, Math.round(span / (33 * s)));
  const size = 14 * s;
  const lamps = Array.from({ length: swags * each }, (_, i) => {
    const x = inset + ((i + 0.5) / each) * span;
    const { y, slope } = curve(x);
    return { x, y: y + 5 * s, free: hung.every((b) => Math.abs(b.x - x) > b.r + 8 * s), colour: i % LAMPS.length, turn: slope * 0.4, phase: rnd() * 6.3, pace: 0.5 + rnd() * 0.5, level: 0 };
  }).filter((l) => l.free);

  const wish = (l: (typeof lamps)[number], t: number) => {
    const rhythm = Math.floor(t / TURN) % 3;
    if (rhythm === 1) return 0.2 + 0.8 * Math.max(0, Math.sin(l.x / (110 * s) - t * 1.8)) ** 0.7;
    if (rhythm === 2) return (Math.floor(t / 1.2) + l.colour) % LAMPS.length < 3 ? 1 : 0.14;
    return Math.sin(t * l.pace + l.phase) > -0.6 ? 1 : 0.18;
  };

  return {
    draw(c: C2, t, dt, still) {
      for (const b of hung) {
        const a = still ? 0 : 0.07 * Math.sin(t * (8 / Math.sqrt(b.long)) + b.phase) + 0.34 * gust(t, b.x / w);
        c.save();
        c.translate(b.x, b.y);
        c.rotate(a);
        c.strokeStyle = rgba(GOLD);
        c.lineWidth = 1.2 * s;
        c.beginPath();
        c.lineTo(0, 0);
        c.lineTo(0, b.long - b.r * 1.1);
        c.stroke();
        c.drawImage(b.img, -b.r * 1.2, b.long - b.r * 1.5, b.r * 2.4, b.r * 2.7);
        c.restore();
      }
      c.drawImage(boughs, 0, 0, w, h);
      for (let i = 0; i <= swags; i++) {
        const x = inset + i * span;
        c.drawImage(tie, x - 14 * s, top - 14 * s, 28 * s, 28 * s);
      }

      for (const [i, l] of lamps.entries()) {
        const goal = still ? 1 : t > (l.x / w) * 1.5 + 0.2 ? wish(l, t) : 0;
        l.level = still ? 1 : l.level + (goal - l.level) * (1 - Math.exp(-dt * (goal > l.level ? 9 : 3.4)));
        // with each rhythm, another shape
        const late = still ? 0 : t - (l.x / w) * 1.4;
        const n = Math.max(0, Math.floor(late / TURN));
        const u = n ? spring(((late / TURN) % 1) * TURN) : 1;
        const [from, into] = [BULBS[(i + n + BULBS.length - 1) % BULBS.length], BULBS[(i + n) % BULBS.length]];
        c.save();
        c.translate(l.x, l.y);
        c.rotate(l.turn + (still ? 0 : 0.16 * gust(t, l.x / w) + 0.04 * Math.sin(t * 1.1 + l.phase)));
        c.fillStyle = rgba(to(GREEN, NIGHT, 0.45));
        c.beginPath();
        c.roundRect(-2.4 * s, -1.5 * s, 4.8 * s, 6 * s, 1.6 * s);
        c.fill();
        lamp(c, l.colour, l.level, 0, 4 * s + size / 2, size, from, { into, u, skip: 2 });
        c.restore();
      }
      c.globalCompositeOperation = 'lighter';
      for (const l of lamps) stamp(c, halo[l.colour], l.x, l.y + size * 0.8, size * 2.6, l.level * 0.62);
    },
  };
}

export function Garland({ at }: { at: 'bar' | 'strip' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, garland);
  return (
    <div className={`x-garland ${at}`} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}

/** The one of the bar: the Shell stays on every page, and this only on the public ones. */
export function BarGarland() {
  return dressed(usePathname()) ? <Garland at="bar" /> : null;
}
