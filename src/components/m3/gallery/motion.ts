/* How the photos of a client's gallery move to a new place when their size, their order or what is shown changes. */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { coverSize, shapeAt } from '../shape';
import { calm } from '../spring';

/** Where a photo is inside the grid, in px. */
export interface Spot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const FLOW = 'flow';

/** A spring of shapes.css for the Web Animations API. */
export function spring(name: 'fast-spatial' | 'default-spatial' | 'slow-spatial' | 'default-effects' | 'slow-effects') {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--spring-${name}`).trim();
  const at = v.indexOf(' ');
  return { duration: parseFloat(v) || 1, easing: at > 0 ? v.slice(at + 1) : 'linear' };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Before {
  at: number;
  rects: Map<string, Rect>;
  /** `keep`: the photo in the middle of the screen stays there. `start`: what comes is seen from its beginning. */
  scroll: 'keep' | 'start' | 'stay';
  middle: { id: string; y: number } | null;
}

/** The lower edge of what stays at the top of the screen, where it rests: a shorter list can have pushed it out of sight. */
const barEnd = () => {
  const bar = document.querySelector<HTMLElement>('.g-bar');
  return bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight : 0;
};

/**
 * Call the returned function right before the change; the layout that follows plays the
 * move. Places are worked out, not read: only the photos on the screen are measured,
 * since they may be caught half way. Resizing the window moves nothing.
 */
export function useFlow(grid: RefObject<HTMLElement | null>, spots: Spot[]) {
  const before = useRef<Before | null>(null);

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    const host = grid.current;
    if (!was || !host || performance.now() - was.at > 600) return;
    let box = host.getBoundingClientRect();
    const bar = barEnd();
    if (was.scroll === 'keep' && was.middle && box.top < bar) {
      const s = spots.find((x) => x.id === was.middle!.id);
      if (s) window.scrollBy({ top: box.top + s.y + s.h / 2 - was.middle.y, behavior: 'instant' });
    } // with nothing to show, on a phone the note goes above the toolbar
    else if (was.scroll === 'start' && (box.top < bar || (!spots.length && window.innerWidth < 840))) window.scrollBy({ top: box.top - bar - 8, behavior: 'instant' });
    box = host.getBoundingClientRect();
    if (calm()) return;

    const vh = window.innerHeight;
    const near = (y: number, h: number, m: number) => y + h > -m && y < vh + m;
    const move = spring('default-spatial');
    const show = spring('default-effects');
    const tiles = new Map([...host.querySelectorAll<HTMLElement>('.g-tile')].map((el) => [el.dataset.id, el]));
    let k = 0;
    for (const s of spots) {
      const el = tiles.get(s.id);
      if (!el) continue;
      const to = { x: box.left + s.x, y: box.top + s.y };
      const from = was.rects.get(s.id);
      if (!near(to.y, s.h, 40) && !(from && near(from.y, from.h, 0) && near(to.y, s.h, vh))) continue;
      const delay = Math.min(k++ * 8, 120);
      if (from && near(from.y, from.h, vh * 0.6)) {
        const x = from.x + from.w / 2 - to.x - s.w / 2;
        const y = from.y + from.h / 2 - to.y - s.h / 2;
        if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(from.w - s.w) < 1) continue;
        el.animate([{ translate: `${x}px ${y}px`, scale: `${from.w / s.w} ${from.h / s.h}` }, { translate: '0 0', scale: '1' }], { id: FLOW, ...move, delay, fill: 'backwards' });
      } else {
        // it was not on the screen: it grows in its place
        el.animate([{ scale: '0.7' }, { scale: '1' }], { id: FLOW, ...move, delay, fill: 'backwards' });
        el.animate([{ opacity: 0 }, { opacity: 1 }], { id: FLOW, ...show, delay, fill: 'backwards' });
      }
    }
  }, [grid, spots]);

  return (scroll: Before['scroll']) => {
    const host = grid.current;
    if (!host) return;
    const box = host.getBoundingClientRect();
    const vh = window.innerHeight;
    const rects = new Map<string, Rect>();
    const moving = new Map<string, HTMLElement>();
    host.querySelectorAll<HTMLElement>('.g-tile').forEach((el) => el.dataset.id && moving.set(el.dataset.id, el));
    let middle: Before['middle'] = null;
    let best = Infinity;
    for (const s of spots) {
      let r: Rect = { x: box.left + s.x, y: box.top + s.y, w: s.w, h: s.h };
      if (r.y + r.h > -vh * 0.6 && r.y < vh * 1.6) {
        const el = moving.get(s.id);
        const flying = el?.getAnimations().filter((a) => a.id === FLOW) ?? [];
        if (el && flying.length) {
          const b = el.getBoundingClientRect();
          r = { x: b.left, y: b.top, w: b.width, h: b.height };
          flying.forEach((a) => a.cancel());
        }
        const off = Math.abs(box.top + s.y + s.h / 2 - vh / 2);
        if (off < best) {
          best = off;
          middle = { id: s.id, y: box.top + s.y + s.h / 2 };
        }
      }
      rects.set(s.id, r);
    }
    before.current = { at: performance.now(), rects, scroll, middle };
  };
}

/** Coming in from the code page: the colour of the album closes as a shape and lets the photos out, one after another. */
export function welcome(grid: HTMLElement | null) {
  if (calm()) return;
  const [w, h] = [document.documentElement.clientWidth, window.innerHeight];
  const veil = document.createElement('div');
  veil.className = 'g-veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.append(veil);
  const at = { x: w / 2, y: h / 2 };
  veil
    .animate(
      [
        { clipPath: shapeAt('cookie9', { ...at, size: coverSize('cookie9', w, h), turn: 0 }) },
        { clipPath: shapeAt('cookie9', { ...at, size: 0, turn: 140 }) },
      ],
      { duration: 900, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'forwards' },
    )
    .finished.then(
      () => veil.remove(),
      () => veil.remove(),
    );
  const move = spring('slow-spatial');
  const show = spring('slow-effects');
  let k = 0;
  grid?.querySelectorAll<HTMLElement>('.g-tile').forEach((el) => {
    if (el.getBoundingClientRect().top > h) return;
    const delay = 380 + Math.min(k++ * 45, 500);
    el.animate([{ scale: '0.6', translate: '0 48px' }, { scale: '1', translate: '0 0' }], { ...move, delay, fill: 'backwards' });
    el.animate([{ opacity: 0 }, { opacity: 1 }], { ...show, delay, fill: 'backwards' });
  });
}
