'use client';

/*
 * Snow over the public site: dots and line snowflakes on one canvas in front of
 * the page, which never takes a press. Each part of the page gives it the colour
 * of its titles, so it is white on black and red, with a soft glow and some golden
 * specks, and on paper it is ice blue and thin, because that is where there is
 * more to read. It settles on the edge under the first photo, over a string of
 * lights that shine through it, moves with the page as if it were in front of it, and
 * the pointer pushes it aside.
 *
 * With less motion asked for it doesn't snow.
 */
import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { calm } from './motion';
import { glow, LAMPS, stamp, WARM } from './retro/xmas-art';

/** Parts of the page with a ground of their own; the rest is paper. */
const GROUNDS = '.hero, .ticker, .wlead, .svsum, .access, .about, .sfoot';
/** What the snow falls behind of: cards, and photos inside the page. */
const CARDS = ':is(main, .sfoot) :is(img, .frame, .piece, .tier, .doors li, .others li, .incl, .how, .card, .fways a):not(.hero *, .wlead *, .home *)';
/** Nothing falls over what can be pressed or filled in. */
const CONTROLS = ':is(main, .sfoot) :is(.pill, .chip, .help, input, button:not(.wlead-ph, .sph))';
const WORDS = ':is(main, .sfoot) :is(h1, h2, h3, p, li, label, dt, dd), .hero .cap';

type Box = [left: number, top: number, right: number, bottom: number];
/** Each column of the snow that settles, in CSS pixels. */
const COL = 5;
/** The snow on paper. */
const ICE = '#7fa9c2';

interface Flake {
  x: number;
  y: number;
  /** how near: 0 to 1 */
  z: number;
  /** a drawn snowflake (its kind), or a dot (-1) */
  kind: number;
  size: number;
  phase: number;
  vx: number;
  vy: number;
}

function drawFlake(c: CanvasRenderingContext2D, f: Flake, t: number) {
  if (f.kind < 0) {
    c.moveTo(f.x + f.size, f.y);
    c.arc(f.x, f.y, f.size, 0, 7);
    return;
  }
  const turn = f.phase + t * (0.12 + 0.2 * f.z) * (f.kind % 2 ? 1 : -1);
  for (let k = 0; k < 6; k++) {
    const a = turn + (k * Math.PI) / 3;
    const [cos, sin] = [Math.cos(a) * f.size, Math.sin(a) * f.size];
    const at = (u: number, v: number) => [f.x + cos * u - sin * v, f.y + sin * u + cos * v] as const;
    c.moveTo(f.x, f.y);
    c.lineTo(...at(1, 0));
    // the small branches of each arm
    for (const [from, len] of f.kind === 0 ? [[0.36, 0.2], [0.64, 0.28]] : f.kind === 1 ? [[0.55, 0.36]] : [[0.72, 0.22]]) {
      c.moveTo(...at(from + len * 0.7, len * 0.8));
      c.lineTo(...at(from, 0));
      c.lineTo(...at(from + len * 0.7, -len * 0.8));
    }
    if (f.kind === 2) {
      c.moveTo(...at(0.36, 0));
      c.lineTo(f.x + Math.cos(a + Math.PI / 3) * f.size * 0.36, f.y + Math.sin(a + Math.PI / 3) * f.size * 0.36);
    }
  }
}

export function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const away = /^\/(quote|gallery|terms)/.test(pathname);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!el || !c || calm()) return;
    const phone = window.matchMedia('(pointer: coarse)').matches;
    let [w, h, k] = [0, 0, 1];
    let flakes: Flake[] = [];
    let bank: number[] = [];
    let grounds: { el: Element; ink: string; first: boolean }[] = [];
    /** Where there is something to read, in the measures of the page: the snow is faint over it. */
    let words: Box[] = [];
    let controls: Box[] = [];
    let cards: Box[] = [];
    const soft = glow([206, 232, 255], 64);
    const gold = glow(WARM, 64);
    const lights = LAMPS.map((l) => glow(l));
    let raf = 0;
    let last = 0;
    let began = 0;
    let scroll = window.scrollY;
    let odd = false;
    let looked = 0;

    const measure = () => {
      const [nw, nh] = [el.clientWidth, el.clientHeight];
      if (nw === w && nh === h) return;
      [w, h] = [nw, nh];
      k = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      const n = Math.round(Math.min(90, Math.max(30, (w * h) / 15000)));
      flakes = Array.from({ length: n }, (_, i) => {
        const z = Math.random();
        const kind = i % 10 < 3 ? i % 3 : -1;
        return { x: Math.random() * w, y: Math.random() * h, z, kind, size: kind < 0 ? 1 + 2.2 * z * z : 6 + 11 * z * z, phase: Math.random() * 6.3, vx: 0, vy: 0 };
      });
      bank = Array.from({ length: Math.ceil(w / COL) + 2 }, () => 0);
    };
    const look = () => {
      grounds = [...document.querySelectorAll(GROUNDS)].map((g) => ({ el: g, ink: getComputedStyle(g).getPropertyValue('--title').trim() || '#f1f0ec', first: g.classList.contains('hero') }));
      const boxes = (of: string) =>
        [...document.querySelectorAll(of)].map((x): Box => {
          const r = x.getBoundingClientRect();
          return [r.left, r.top + window.scrollY, r.right, r.bottom + window.scrollY];
        }).filter(([l, t, r, b]) => r > l && b > t);
      words = boxes(WORDS);
      controls = boxes(CONTROLS);
      // only the outer ones: a photo inside a card would open a hole in it
      const all = boxes(CARDS);
      cards = all.filter((a, i) => !all.some((b, j) => i !== j && b[0] <= a[0] && b[1] <= a[1] && b[2] >= a[2] && b[3] >= a[3] && (j < i || b.some((v, n) => v !== a[n]))));
    };
    // soft hills, always the same ones
    const hill = (x: number) => 0.55 + 0.25 * Math.sin(x * 0.0113 + 1) + 0.2 * Math.sin(x * 0.031 + 4);

    const draw = (now: number) => {
      raf = 0;
      if (document.hidden || document.documentElement.classList.contains('held')) return void (last = 0);
      raf = requestAnimationFrame(draw);
      const moved = window.scrollY - scroll;
      // half the pictures are enough on a phone while the page is still
      odd = !odd;
      if (phone && odd && !moved && last) return;
      if (now - looked > 700) {
        looked = now;
        measure();
        look();
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      began ||= now;
      scroll += moved;
      const t = (now - began) / 1000;
      const hero = grounds.find((g) => g.first)?.el.getBoundingClientRect();
      const deep = phone ? 18 : 34;

      for (const f of flakes) {
        f.vx *= 1 - 1.6 * dt;
        f.vy *= 1 - 1.6 * dt;
        f.x += (Math.sin(t * (0.4 + 0.3 * f.z) + f.phase) * (7 + 9 * f.z) + f.vx) * dt;
        const before = f.y;
        f.y += (16 + 34 * f.z + f.vy) * dt - moved * (0.2 + 0.5 * f.z);
        const m = f.size + 4;
        if (f.x < -m) f.x = w + m;
        else if (f.x > w + m) f.x = -m;
        // past an edge it comes in by the other one, however far the page jumped
        if (f.y > h + m || f.y < -m) {
          const lap = h + 2 * m;
          f.y = ((((f.y + m) % lap) + lap) % lap) - m;
          f.x = Math.random() * w;
        }
        // it lands on the edge under the first photo
        const col = Math.round(f.x / COL);
        if (hero && !moved && before < hero.bottom && f.y >= hero.bottom - (bank[col] ?? 0) && f.z > 0.25 && col > 1 && col < bank.length - 2) {
          for (let i = -2; i < 3; i++) bank[col + i] = Math.min(deep * 0.6, bank[col + i] + f.size * 0.16 * (3 - Math.abs(i)));
          f.y = -m;
          f.x = Math.random() * w;
        }
      }

      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, w, h);
      c.lineCap = 'round';
      const paint = (ink: string, top: number, bottom: number, all: boolean) => {
        const near = flakes.filter((f, i) => f.y + f.size > top && f.y - f.size < bottom && (all || i % 3 === 0));
        if (!near.length) return;
        c.save();
        c.beginPath();
        c.rect(0, top, w, bottom - top);
        c.clip();
        const [from, to] = [top + scroll, bottom + scroll];
        const over = cards.filter((x) => x[1] < to && x[3] > from);
        if (over.length) {
          c.beginPath();
          c.rect(0, top, w, bottom - top);
          for (const [l, t0, r, b] of over) c.rect(l, t0 - scroll, r - l, b - t0);
          c.clip('evenodd');
        }
        const inView = (x: Box) => x[1] - 30 < to && x[3] + 30 > from;
        const [read, press] = [words.filter(inView), controls.filter(inView)];
        c.fillStyle = c.strokeStyle = ink;
        for (const f of near) {
          const [y, s] = [f.y + scroll, f.size + 2];
          const on = ([l, t0, r, b]: Box) => f.x + s > l && f.x - s < r && y + s > t0 && y - s < b;
          if (press.some(on)) continue;
          const faint = read.some(on);
          c.globalAlpha = Math.min(1, t / 1.6) * (faint ? 0.3 : 0.6 + 0.4 * f.z);
          c.lineWidth = 0.9 + 0.7 * f.z;
          const golden = all && f.kind < 0 && flakes.indexOf(f) % 4 === 0;
          if (all && !faint) {
            // the specks breathe
            const a = c.globalAlpha;
            stamp(c, golden ? gold : soft, f.x, f.y, golden ? 9 + f.size * 5 : f.size * (f.kind < 0 ? 4 : 2.2), a * (golden ? 0.6 + 0.4 * Math.sin(t * 1.4 + f.phase) : 0.5));
            c.globalAlpha = a;
          }
          c.fillStyle = golden ? '#ffe2a6' : ink;
          c.beginPath();
          drawFlake(c, f, t);
          if (f.kind < 0) c.fill();
          else c.stroke();
        }
        c.restore();
      };
      // each part in its colour, and paper between them
      let from = 0;
      const seen = grounds.map((g) => ({ ...g, r: g.el.getBoundingClientRect() })).filter(({ r }) => r.bottom > 0 && r.top < h && r.height).sort((a, b) => a.r.top - b.r.top);
      for (const g of seen) {
        if (g.r.top > from) paint(ICE, from, g.r.top, false);
        paint(g.ink, Math.max(0, g.r.top, from), Math.min(h, g.r.bottom), true);
        from = Math.max(from, g.r.bottom);
      }
      if (from < h) paint(ICE, from, h, false);

      if (hero && hero.bottom > 0 && hero.bottom - deep * 2 < h) {
        const grown = 1 - Math.exp(-Math.max(0, t - 1) / 9);
        const snowAt = (i: number) => hero.bottom - deep * hill(i * COL) * grown - (bank[i] ?? 0);
        c.globalAlpha = 1;
        const cold = c.createLinearGradient(0, hero.bottom - deep, 0, hero.bottom);
        cold.addColorStop(0, '#f4f8fa');
        cold.addColorStop(1, '#c3d3de');
        c.fillStyle = cold;
        c.beginPath();
        c.moveTo(0, hero.bottom + 1);
        for (let i = 0; i < bank.length; i++) c.lineTo(i * COL, snowAt(i));
        c.lineTo(w, hero.bottom + 1);
        c.fill();
        // the lights under it: a pool of colour in the snow, and a little of it in the air
        const gap = phone ? 74 : 128;
        for (let i = 0; i < w / gap; i++) {
          const x = (i + 0.5 + 0.22 * Math.sin(i * 2.4)) * gap;
          const y = snowAt(Math.round(x / COL)) + deep * 0.2;
          const level = grown * (0.62 + 0.38 * Math.sin(t * 0.9 + i * 1.9));
          const light = lights[i % lights.length];
          c.save();
          c.clip();
          stamp(c, light, x, y, deep * 3.4, level, deep * 2);
          stamp(c, light, x, y, deep * 1.6, level);
          c.restore();
          stamp(c, light, x, y, deep * 2.6, level * 0.55);
        }
        // what is too steep slides down
        for (let i = 1; i < bank.length - 1; i++) bank[i] += ((bank[i - 1] + bank[i + 1]) / 2 - bank[i]) * 0.02;
      }
    };
    const wake = () => {
      if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
    };
    // whatever covers the page tells nobody when it leaves
    const nap = setInterval(wake, 400);
    const push = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      for (const f of flakes) {
        const [dx, dy] = [f.x - e.clientX, f.y - e.clientY];
        const far = Math.hypot(dx, dy);
        if (far > 130 || !far) continue;
        const by = (1 - far / 130) * (0.4 + f.z);
        f.vx += (e.movementX * 1.6 + (dx / far) * 14) * by;
        f.vy += (e.movementY * 1.2 + (dy / far) * 9) * by;
      }
    };
    window.addEventListener('pointermove', push, { passive: true });
    document.addEventListener('visibilitychange', wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(nap);
      window.removeEventListener('pointermove', push);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [pathname, away]);

  return away ? null : <canvas ref={canvas} className="snow" aria-hidden="true" />;
}
