'use client';

import { useEffect, useRef, useState } from 'react';

const LONG_PRESS_MS = 280;

export const moved = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, it);
  return next;
};

/**
 * Photos put in order by dragging. With a mouse, drag at once; with a finger,
 * press and hold first, so that a swipe still scrolls. A press that isn't a
 * drag is a tap. The page, or the window the photos are in, scrolls by itself
 * while one is held near an edge. Nothing moves or changes size until it is let
 * go: `spot` tells where it would land, beside which photo and on which side.
 */
export interface Spot {
  over: string;
  after: boolean;
}
export function useSortable({ onDrop, onTap, disabled }: { /** the one held was let go there */ onDrop: (id: string, spot: Spot) => void; onTap: (id: string) => void; disabled?: boolean }) {
  /** The one held, and its shape. */
  const [held, setHeld] = useState<{ id: string; ratio: number } | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const live = useRef({ onDrop, onTap });
  live.current = { onDrop, onTap };
  /**
   * Let go without dragging. It counts on the click that follows: a window
   * opened before it would get that click. Now and then a phone sends none, and
   * then it counts by itself.
   */
  const tapped = useRef<{ id: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const tap = () => {
    const t = tapped.current;
    if (!t) return;
    clearTimeout(t.timer);
    tapped.current = null;
    live.current.onTap(t.id);
  };
  const drag = useRef<{ id: string; pointer: number; x: number; y: number; touch: boolean; active: boolean; spot?: Spot; timer?: ReturnType<typeof setTimeout>; raf?: number } | null>(null);

  const place = (x: number, y: number) => {
    const d = drag.current;
    if (!d?.active) return;
    // beside the pointer, so that it doesn't cover the place it points at
    if (ghostRef.current) ghostRef.current.style.transform = `translate(${x}px, ${y}px) ${d.touch ? 'translate(-50%, calc(-100% - 28px))' : 'translate(14px, 14px)'}`;
    // the nearest photo, so that the gaps between them and the end of a row count too
    let near = Infinity;
    let next: Spot | undefined;
    gridRef.current?.querySelectorAll<HTMLElement>('[data-oid]').forEach((el) => {
      const r = el.parentElement!.getBoundingClientRect();
      const far = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (far < near) {
        near = far;
        next = { over: el.dataset.oid!, after: x > r.left + r.width / 2 };
      }
    });
    if (!next || (next.over === d.spot?.over && next.after === d.spot.after)) return;
    d.spot = next;
    setSpot(next);
  };
  const autoScroll = () => {
    const d = drag.current;
    if (!d?.active) return;
    // beside a photo, its words scroll by themselves, and so does the form of the site on a computer
    const words = gridRef.current?.closest<HTMLElement>('.photowords');
    const form = gridRef.current?.closest<HTMLElement>('.ed-form');
    const box = words && getComputedStyle(words).overflowY === 'auto' ? words : form && getComputedStyle(form).overflowY === 'scroll' ? form : gridRef.current?.closest<HTMLElement>('.s-dbody');
    const r = box?.getBoundingClientRect();
    const [top, bottom] = r ? [r.top, r.bottom] : [0, window.innerHeight];
    const edge = 80;
    const v = d.y < top + edge ? -(top + edge - d.y) / 4 : d.y > bottom - edge ? (d.y - (bottom - edge)) / 4 : 0;
    if (v) {
      (box ?? window).scrollBy(0, v);
    }
    place(d.x, d.y);
    d.raf = requestAnimationFrame(autoScroll);
  };
  const begin = () => {
    const d = drag.current;
    if (!d) return;
    d.active = true;
    const el = gridRef.current?.querySelector<HTMLElement>(`[data-oid="${CSS.escape(d.id)}"]`);
    setHeld({ id: d.id, ratio: el?.offsetHeight ? el.offsetWidth / el.offsetHeight : 1 });
    navigator.vibrate?.(10);
    requestAnimationFrame(() => requestAnimationFrame(() => drag.current && place(drag.current.x, drag.current.y)));
    d.raf = requestAnimationFrame(autoScroll);
  };
  const end = (drop = false) => {
    const d = drag.current;
    if (!d) return;
    clearTimeout(d.timer);
    if (d.raf) cancelAnimationFrame(d.raf);
    drag.current = null;
    setHeld(null);
    setSpot(null);
    if (drop && d.active && d.spot) live.current.onDrop(d.id, d.spot);
  };

  // while dragging with a finger, it moves the photo instead of the page
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const stop = (e: TouchEvent) => drag.current?.active && e.preventDefault();
    grid.addEventListener('touchmove', stop, { passive: false });
    return () => {
      grid.removeEventListener('touchmove', stop);
      const d = drag.current;
      clearTimeout(d?.timer);
      clearTimeout(tapped.current?.timer);
      if (d?.raf) cancelAnimationFrame(d.raf);
      drag.current = null;
    };
  }, []);

  const tile = (id: string) => ({
    'data-oid': id,
    'data-drag': held?.id === id || undefined,
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 || disabled) return;
      end();
      const touch = e.pointerType !== 'mouse';
      drag.current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, touch, active: false };
      if (touch) drag.current.timer = setTimeout(begin, LONG_PRESS_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointer) return;
      const far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (d.active) {
        d.x = e.clientX;
        d.y = e.clientY;
        return place(d.x, d.y);
      }
      if (d.touch && far > 8) end(); // a swipe: let the page scroll
      else if (!d.touch && far > 5) {
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        d.x = e.clientX;
        d.y = e.clientY;
        begin();
      }
    },
    onPointerUp: () => {
      const d = drag.current;
      const still = !!d && !d.active;
      end(true);
      if (still) tapped.current = { id, timer: setTimeout(tap, 150) };
    },
    onClick: tap,
    onPointerCancel: () => end(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return { held, spot, gridRef, ghostRef, tile };
}
