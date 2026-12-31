'use client';

/*
 * The garland under the header: pine in swags from nail to nail, a string of
 * old coloured bulbs in it and glass balls that hang from the nails. The bulbs
 * come on one after another, then change of rhythm now and then: each at its own
 * pace, a wave that runs along, one colour after another. Each one lights the
 * needles around it. The pointer sets the balls swinging.
 */
import { useEffect, useRef } from 'react';
import { ball, bulb, dice, glow, LAMPS, plate, rgba, stamp, to, twig, WHITE, type C2, type RGB } from './xmas-art';
import { useScene, type Scene } from './useScene';

const GLASS: RGB[] = [[214, 158, 58], [22, 132, 92], [196, 40, 44], [44, 98, 186]];
/** Seconds each rhythm lasts. */
const TURN = 13;

interface Ball { x: number; y: number; long: number; r: number; img: HTMLCanvasElement; angle: number; speed: number; phase: number }
interface Pointer { x: number; y: number; push: number }

function garland(w: number, h: number, k: number, pointer: Pointer): Scene {
  const rnd = dice(24);
  /** Everything grows a little with the window. */
  const s = Math.max(0.74, Math.min(1.5, w / 1700));
  const swags = Math.max(2, Math.round(w / (330 * s)));
  const span = w / swags;
  const [top, sag] = [7 * s, 30 * s];
  const curve = (x: number) => {
    const u = (((x % span) + span) % span) / span;
    return { y: top + sag * 4 * u * (1 - u), slope: Math.atan((sag * 4 * (1 - 2 * u)) / span) };
  };

  const pine = plate(w, h, k, (c) => {
    c.lineCap = 'round';
    c.lineWidth = Math.max(0.75, 0.95 * s);
    // from the dark inside out to the tips
    for (const [shade, fat, step] of [[0, 1, 5], [0.35, 0.85, 6], [0.7, 0.62, 8]] as const) {
      for (let x = -20; x < w + 20; x += step * s) {
        const { y, slope } = curve(x);
        // fuller at the nails
        const full = 1 + 0.35 * Math.abs(((x / span) % 1) * 2 - 1) ** 4;
        const side = rnd() < 0.5 ? -1 : 1;
        const angle = slope + (rnd() < 0.72 ? 0 : Math.PI) + side * (0.25 + rnd() * 0.75);
        twig(c, rnd, x, y + (rnd() - 0.5) * 7 * s, angle, (9 + 13 * rnd()) * s * fat * full, 9.5 * s, shade * (0.75 + 0.4 * rnd()));
      }
    }
    // a little frost on what looks up
    c.strokeStyle = 'rgba(226,240,244,0.55)';
    c.lineWidth = 0.9 * s;
    c.beginPath();
    for (let x = 0; x < w; x += 5 * s) {
      if (rnd() < 0.45) continue;
      const { y, slope } = curve(x);
      const [px, py, a] = [x, y - (2 + 7 * rnd()) * s, slope - 0.3 - rnd() * 0.7];
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(a) * 5 * s, py + Math.sin(a) * 5 * s);
    }
    c.stroke();
  });

  const r = 6.4 * s;
  const off = LAMPS.map((l) => bulb(l, r, k, false));
  const on = LAMPS.map((l) => bulb(l, r, k, true));
  const halo = LAMPS.map((l) => glow(l));
  const each = Math.max(5, Math.round(span / (46 * s)));
  const reach = 40 * s;
  const lamps = Array.from({ length: swags * each }, (_, i) => {
    const x = ((i + 0.5) / each) * span;
    const { y, slope } = curve(x);
    const colour = i % LAMPS.length;
    const at = { x, y: y + (3 + 5 * rnd()) * s };
    // the needles this bulb lights: the pine around it, in its colour
    const lit = plate(reach * 2, reach * 2, k, (c) => {
      c.drawImage(pine, (x - reach) * k, (at.y - reach) * k, reach * 2 * k, reach * 2 * k, 0, 0, reach * 2, reach * 2);
      const g = c.createRadialGradient(reach, reach + r, 0, reach, reach + r, reach);
      g.addColorStop(0, rgba(to(LAMPS[colour], WHITE, 0.25), 0.95));
      g.addColorStop(0.45, rgba(LAMPS[colour], 0.42));
      g.addColorStop(1, rgba(LAMPS[colour], 0));
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = g;
      c.fillRect(0, 0, reach * 2, reach * 2);
    });
    return { ...at, colour, lit, turn: slope * 0.5 + (i % 2 ? 0.42 : -0.42) + (rnd() - 0.5) * 0.3, phase: rnd() * 6.3, pace: 0.5 + rnd() * 0.5, level: 0 };
  });

  const balls: Ball[] = [];
  const hang = (x: number, long: number, size: number, tone: number) => {
    if (x < -4 || x > w + 4) return;
    balls.push({ x, y: curve(x).y + 2 * s, long: long * s, r: size * s, img: ball(GLASS[tone % GLASS.length], size * s, k, (tone + balls.length) % 2 === 0), angle: 0, speed: 0, phase: rnd() * 6.3 });
  };
  for (let n = 0; n <= swags; n++) {
    // shorter on a phone, where the title of a page is close
    const short = w < 700 ? 0.68 : 1;
    hang(n * span - 13 * s, 24 * short, 10, n + 1);
    hang(n * span + 11 * s, 40 * short, w < 700 ? 11 : 13, n * 3);
  }

  /** How bright a bulb wants to be, 0 to 1. */
  const wish = (l: (typeof lamps)[number], t: number) => {
    const rhythm = Math.floor(t / TURN) % 3;
    if (rhythm === 1) return 0.22 + 0.78 * Math.max(0, Math.sin(l.x / (150 * s) - t * 1.7)) ** 0.7;
    if (rhythm === 2) return (Math.floor(t / 1.3) + l.colour) % LAMPS.length < 3 ? 1 : 0.12;
    return Math.sin(t * l.pace + l.phase) > -0.55 ? 1 : 0.14;
  };

  return {
    draw(c: C2, t, dt, still) {
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(214,176,98,0.9)';
      for (const b of balls) {
        // a pendulum in a light wind
        const near = Math.exp(-(((pointer.x - b.x) / (70 * s)) ** 2)) * (pointer.y < h * 1.25 ? 1 : 0);
        b.speed += (-Math.sin(b.angle) * (420 / b.long) + Math.sin(t * 0.8 + b.phase) * 0.35 + pointer.push * near * 0.5) * dt;
        b.speed *= Math.exp(-0.75 * dt);
        b.angle = Math.max(-1, Math.min(1, b.angle + b.speed * dt));
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.angle);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, b.long - b.r * 0.4);
        c.stroke();
        c.drawImage(b.img, -b.r * 1.2, b.long - b.r * 0.7, b.r * 2.4, b.r * 2.8);
        c.restore();
      }
      pointer.push *= Math.exp(-6 * dt);
      c.drawImage(pine, 0, 0, w, h);

      for (const l of lamps) {
        // they come on from one side to the other; a filament heats fast and cools slowly
        const goal = still ? 1 : t * 1.1 > (l.x / w) * 1.8 + 0.2 ? wish(l, t) : 0;
        l.level = still ? 1 : l.level + (goal - l.level) * (1 - Math.exp(-dt * (goal > l.level ? 9 : 3.2)));
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = l.level;
        c.drawImage(l.lit, l.x - reach, l.y - reach, reach * 2, reach * 2);
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(l.x, l.y);
        c.rotate(l.turn + (still ? 0 : Math.sin(t * 1.1 + l.phase) * 0.05));
        for (const [img, a] of [[off[l.colour], 1], [on[l.colour], l.level]] as const) {
          c.globalAlpha = a;
          c.drawImage(img, -r * 1.5, -r, r * 3, r * 5);
        }
        c.restore();
      }
      c.globalCompositeOperation = 'lighter';
      for (const l of lamps) {
        const [x, y] = [l.x - Math.sin(l.turn) * r * 1.7, l.y + Math.cos(l.turn) * r * 1.7];
        stamp(c, halo[l.colour], x, y, r * 8, l.level * 0.62);
      }
    },
  };
}

export function Garland() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<Pointer>({ x: -999, y: 9999, push: 0 });
  useScene(canvas, (w, h, k) => garland(w, h, k, pointer.current));
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = canvas.current;
      if (!el || e.pointerType !== 'mouse' || window.scrollY > el.clientHeight) return;
      const box = el.getBoundingClientRect();
      const p = pointer.current;
      [p.x, p.y] = [e.clientX - box.left, e.clientY - box.top];
      p.push = Math.max(-60, Math.min(60, p.push + e.movementX * 1.6));
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return <canvas ref={canvas} className="garland" aria-hidden="true" />;
}
