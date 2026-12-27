/* How the photos of a client's gallery move: to a new place in the grid, into the viewer and back. */
import { useLayoutEffect, useRef, type RefObject } from 'react';

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FLOW = 'flow';

/** The visitor asked their device for less motion. */
export const calm = () => typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * While something covers the page, the page behind stays still. Hiding its scrollbar would make it wider,
 * lay every row out again and lose the visitor's place, so the page keeps the room the scrollbar took.
 */
export function useHeldPage() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.style.setProperty('--sb', `${window.innerWidth - html.clientWidth}px`);
    html.classList.add('held');
    return () => {
      html.classList.remove('held');
      html.style.removeProperty('--sb');
    };
  }, []);
}

/** The move that makes something drawn at `to` look as if it were at `from`; both keep their own shape. */
const offset = (from: DOMRect, to: DOMRect) => ({
  x: from.left + from.width / 2 - (to.left + to.width / 2),
  y: from.top + from.height / 2 - (to.top + to.height / 2),
});

/**
 * Photos travel from where they were to where the new layout puts them. Call the returned function
 * right before a change (size, order, chapter); the layout that follows plays the move.
 * Resizing the window moves nothing.
 */
export function useFlow(gridRef: RefObject<HTMLElement | null>, layout: unknown) {
  const before = useRef<{ at: number; rects: Map<string, DOMRect> } | null>(null);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    const grid = gridRef.current;
    if (!was || !grid || performance.now() - was.at > 500) return;
    const tiles = [...grid.querySelectorAll<HTMLElement>('.tile')];
    tiles.forEach((el) => el.getAnimations().forEach((a) => a.id === FLOW && a.cancel()));
    const vh = window.innerHeight;
    const near = (r: DOMRect, m: number) => r.bottom > -m && r.top < vh + m;
    let k = 0;
    // read every place first, then move: no layout in between
    const moves = tiles.map((el) => [el, el.getBoundingClientRect(), was.rects.get(el.dataset.id ?? '')] as const);
    for (const [el, to, from] of moves) {
      if (!near(to, 80) && !(from && near(from, 0) && near(to, vh))) continue;
      const delay = Math.min(k++ * 14, 160);
      // a photo still loading is an empty frame: it comes up in place instead of crossing the page
      if (from && near(from, vh * 0.6) && el.classList.contains('in')) {
        const { x, y } = offset(from, to);
        const sx = from.width / to.width;
        const sy = from.height / to.height;
        if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(sx - 1) < 0.01) continue;
        el.animate([{ translate: `${x}px ${y}px`, scale: `${sx} ${sy}` }, { translate: '0px 0px', scale: '1 1' }], {
          id: FLOW,
          duration: 620,
          delay,
          easing: OUT,
          fill: 'backwards',
        });
      } else {
        // it was not on the screen: it comes up in place
        el.animate([{ opacity: 0, translate: '0px 26px', scale: '0.94' }, { opacity: 1, translate: '0px 0px', scale: '1' }], {
          id: FLOW,
          duration: 560,
          delay,
          easing: OUT,
          fill: 'backwards',
        });
      }
    }
  }, [gridRef, layout]);

  return () => {
    const grid = gridRef.current;
    if (!grid || calm()) return;
    const rects = new Map<string, DOMRect>();
    grid.querySelectorAll<HTMLElement>('.tile').forEach((el) => rects.set(el.dataset.id ?? '', el.getBoundingClientRect()));
    before.current = { at: performance.now(), rects };
  };
}

/** The photo leaves its place in the grid and grows into the viewer. `fit` is where it ends, whole. */
export function flyIn(tile: HTMLElement, pane: HTMLElement, fit: DOMRect) {
  const from = tile.getBoundingClientRect();
  const stage = pane.parentElement!;
  const base = stage.getBoundingClientRect();
  const s = Math.max(from.width / fit.width, from.height / fit.height);
  // the pane scales from its corner, so the photo's centre is measured from there
  const x = from.left + from.width / 2 - base.left - (fit.left - base.left + fit.width / 2) * s;
  const y = from.top + from.height / 2 - base.top - (fit.top - base.top + fit.height / 2) * s;
  stage.style.overflow = 'visible';
  tile.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 300 });
  // what the chapter bar covers of the photo stays covered at the start
  const bar = document.querySelector('.bar')?.getBoundingClientRect().bottom ?? 0;
  const cut = from.top < bar ? `inset(${(bar - base.top - y) / s}px -100vw -100vh)` : 'inset(-100vh -100vw)';
  const a = pane.animate([{ translate: `${x}px ${y}px`, scale: `${s}`, clipPath: cut }, { translate: '0px 0px', scale: '1', clipPath: 'inset(-100vh -100vw)' }], { duration: 520, easing: OUT });
  const done = () => (stage.style.overflow = '');
  a.onfinish = done;
  a.oncancel = done;
}

/** The dark that covered the page lifts. */
export function lift(ms: number) {
  if (calm()) return;
  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.append(veil);
  veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => veil.remove();
}

/** The viewer closes: the photo goes back to its place in the grid while the page comes up behind it. */
export function flyBack(viewer: Element | null, tile: HTMLElement | null) {
  const img = viewer?.querySelector<HTMLImageElement>('.pane:not(.ghost) .full');
  if (!viewer || !img) return;
  const from = img.getBoundingClientRect();
  // after moving through the set the photo may be far down the page: take the page to it
  const seen = (r: DOMRect) => (Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 64)) / Math.min(r.height, window.innerHeight - 64);
  if (tile && seen(tile.getBoundingClientRect()) < 0.4) tile.scrollIntoView({ block: 'center', behavior: 'instant' });
  if (calm()) return;
  lift(380);
  if (!tile || !from.width) return;
  const to = tile.getBoundingClientRect();
  const { x, y } = offset(from, to);
  const s = Math.max(from.width / to.width, from.height / to.height);
  const ghost = document.createElement('img');
  ghost.className = 'homing';
  ghost.alt = '';
  // the small one is there for sure; the large one may still be on its way
  ghost.src = img.complete && img.naturalWidth ? img.currentSrc : (tile.querySelector('img')?.currentSrc ?? img.src);
  Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: getComputedStyle(tile).borderRadius });
  document.body.append(ghost);
  tile.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 440 });
  ghost.animate([{ translate: `${x}px ${y}px`, scale: `${s}` }, { translate: '0px 0px', scale: '1' }], { duration: 460, easing: OUT, fill: 'forwards' }).onfinish = () => ghost.remove();
}

/** From one photo to the next: the old one leaves to one side and the new one tunes in from the other. */
export function turn(pane: HTMLElement, ghost: HTMLElement | null, dir: 1 | -1) {
  if (ghost) {
    ghost.classList.add('ghost');
    pane.parentElement!.prepend(ghost);
    ghost.animate([{ translate: '0px 0px', opacity: 1 }, { translate: `${-9 * dir}% 0px`, opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
  }
  pane.animate(
    [
      { translate: `${9 * dir}% 0px`, opacity: 0, filter: 'grayscale(1) contrast(1.4)' },
      { opacity: 1, filter: 'grayscale(1) contrast(1.4)', offset: 0.4 },
      { translate: '0px 0px', opacity: 1, filter: 'grayscale(0) contrast(1)' },
    ],
    { duration: 650, easing: OUT },
  );
}
