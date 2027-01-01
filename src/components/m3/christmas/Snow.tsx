'use client';

/*
 * Snow over the public pages: soft Material shapes that turn as they fall. It is in
 * front of the page, but only on what is empty and on the opening photo: when a flake
 * comes near words, a card or something to press it melts, and grows again past it.
 * It moves with the page, and the pointer pushes it aside. With less motion asked
 * for it doesn't snow.
 */
import { useEffect, useRef } from 'react';
import { calm } from '../spring';
import { fillShape, FLAKES, glow, plate, rgba, stamp, type RGB } from './art';

/** What it never falls on. */
const KEEP = '.m3-main :is(h1, h2, h3, p, li, label, dt, dd, button, input, textarea, a, img, .m-card, .m-toolbar, .cap, .x-winter)';
/** And the one photo it does. */
const OPEN = '.h-stage';
const ON_PHOTO: RGB[] = [[255, 255, 255], [214, 236, 255]];
const ON_LIGHT: RGB[] = [[116, 178, 236], [158, 200, 244], [150, 214, 214]];
const ON_DARK: RGB[] = [[240, 248, 255], [176, 214, 255], [255, 224, 168]];

interface Flake {
  x: number;
  y: number;
  /** How near it is, 0 to 1. */
  z: number;
  size: number;
  shape: number;
  tone: number;
  phase: number;
  spin: number;
  vx: number;
  vy: number;
  /** 1 as it is, 0 melted. */
  here: number;
}
type Box = [left: number, top: number, right: number, bottom: number];

const SIDE = 48;
const stamps = (tones: RGB[]) => FLAKES.map((id) => tones.map((tone) => plate(SIDE, SIDE, 1, (c) => fillShape(c, rgba(tone), id, SIDE / 2, SIDE / 2, SIDE * 0.94))));

export function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!el || !c || calm()) return;
    const phone = window.matchMedia('(pointer: coarse)').matches;
    /** As the page is, which can be set in the Studio and not by the device. */
    let dark = false;
    const art = { photo: stamps(ON_PHOTO), light: stamps(ON_LIGHT), dark: stamps(ON_DARK) };
    const halo = glow([196, 226, 255], 64);
    let [w, h, k] = [0, 0, 1];
    let flakes: Flake[] = [];
    let keep: Box[] = [];
    let open: Box | null = null;
    let pane: Box = [0, 0, 0, 0];
    let [raf, last, began, looked] = [0, 0, 0, 0];
    let scroll = window.scrollY;

    const measure = () => {
      const [nw, nh] = [el.clientWidth, el.clientHeight];
      if (nw === w && nh === h) return;
      [w, h] = [nw, nh];
      k = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      const n = Math.round(Math.min(100, Math.max(30, (w * h) / 17000)));
      flakes = Array.from({ length: n }, () => {
        const z = Math.random();
        return { x: Math.random() * w, y: Math.random() * h, z, size: 6 + 18 * z * z, shape: Math.floor(Math.random() * FLAKES.length), tone: Math.floor(Math.random() * 6), phase: Math.random() * 6.3, spin: (Math.random() - 0.5) * 1.6, vx: 0, vy: 0, here: 0 };
      });
    };
    /** In the measures of the page, so that it holds while it scrolls. */
    const look = () => {
      const box = (x: Element): Box => {
        const r = x.getBoundingClientRect();
        return [r.left, r.top + window.scrollY, r.right, r.bottom + window.scrollY];
      };
      const main = document.querySelector('.m3-main');
      const photo = document.querySelector(OPEN);
      pane = main ? box(main) : [0, 0, 0, 0];
      open = photo ? box(photo) : null;
      const [from, to] = [window.scrollY - h, window.scrollY + h * 2];
      keep = [...document.querySelectorAll(KEEP)]
        .filter((x) => !(x.tagName === 'IMG' && x.closest(OPEN)))
        .map(box)
        .filter(([l, t, r, b]) => r > l && b > t && b > from && t < to);
    };

    const draw = (now: number) => {
      raf = 0;
      if (document.hidden || document.querySelector('dialog[open]')) {
        c.clearRect(0, 0, w, h);
        last = 0;
        return;
      }
      raf = requestAnimationFrame(draw);
      const moved = window.scrollY - scroll;
      // thirty pictures a second are enough on a phone while the page is still, and sixty anywhere
      if (last && now - last < (phone && !moved ? 30 : 15)) return;
      if (now - looked > 500) {
        looked = now;
        dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
        measure();
        look();
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      began ||= now;
      scroll += moved;
      const t = (now - began) / 1000;
      const ink = dark ? art.dark : art.light;

      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.vx *= 1 - 1.7 * dt;
        f.vy *= 1 - 1.7 * dt;
        f.x += (Math.sin(t * (0.4 + 0.3 * f.z) + f.phase) * (8 + 12 * f.z) + f.vx) * dt;
        f.y += (15 + 34 * f.z + f.vy) * dt - moved * (0.35 + 0.5 * f.z);
        const m = f.size;
        if (f.x < pane[0] - m) f.x = pane[2] + m * 0.9;
        else if (f.x > pane[2] + m) f.x = pane[0] - m * 0.9;
        // past an edge it comes in by the other one, however far the page jumped
        if (f.y > h + m || f.y < -m) {
          const lap = h + 2 * m;
          f.y = ((((f.y + m) % lap) + lap) % lap) - m;
          f.x = pane[0] + Math.random() * (pane[2] - pane[0]);
          f.here = 0;
        }
        const r = f.size / 2;
        const y = f.y + scroll;
        // it looks a little ahead, to be gone when it gets there
        const near = ([l, top, right, b]: Box, by: number) => f.x + r + by > l && f.x - r - by < right && y + r + by * 2 > top && y - r - by < b;
        const out = f.x - r < pane[0] || f.x + r > pane[2] || y - r < pane[1] || y + r > pane[3];
        const blocked = out || keep.some((x) => near(x, 2));
        const goal = blocked || keep.some((x) => near(x, 12)) ? 0 : 1;
        // a jump of the page leaves no time to melt
        f.here = blocked ? Math.max(0, f.here - dt * 9) : f.here + (goal - f.here) * (1 - Math.exp(-dt * (goal ? 3 : 8)));
        if (blocked && moved) f.here = 0;
        if (f.here < 0.03) continue;
        const white = open && f.x > open[0] && f.x < open[2] && y > open[1] && y < open[3];
        // the corners of the photo and its edge are neither one thing nor the other
        const set = white ? art.photo : ink;
        const kind = set[f.shape];
        const size = f.size * f.here;
        const a = Math.min(1, t / 1.6) * (0.45 + 0.5 * f.z);
        if (white || dark) stamp(c, halo, f.x, f.y, size * 1.7, a * 0.55);
        c.globalAlpha = a;
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.phase + t * f.spin);
        c.drawImage(kind[f.tone % kind.length], -size / 2, -size / 2, size, size);
        c.restore();
      }
      c.globalAlpha = 1;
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
  }, []);

  return <canvas ref={canvas} className="x-snow" aria-hidden="true" />;
}
