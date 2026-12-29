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
 * while one is held near an edge.
 */
export function useSortable({ onMove, onDrop, onTap, disabled }: { onMove: (id: string, over: string) => void; /** the one held was let go */ onDrop?: (id: string) => void; onTap: (id: string) => void; disabled?: boolean }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const live = useRef({ onMove, onDrop, onTap });
  live.current = { onMove, onDrop, onTap };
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
  const drag = useRef<{ id: string; pointer: number; x: number; y: number; touch: boolean; active: boolean; /** the last photo it passed over, where and when */ last?: { over: string; x: number; y: number; at: number }; timer?: ReturnType<typeof setTimeout>; raf?: number } | null>(null);

  const place = (x: number, y: number, drop = false) => {
    const d = drag.current;
    if (!d?.active) return;
    if (ghostRef.current) ghostRef.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-oid]');
    const over = hit && gridRef.current?.contains(hit) ? hit.dataset.oid : undefined;
    if (!over || over === d.id) return;
    // photos have different widths: after a change the same one may still be under the finger
    const now = performance.now();
    if (d.last && ((!drop && now - d.last.at < 170) || ((drop || d.last.over === over) && Math.hypot(x - d.last.x, y - d.last.y) < 16))) return;
    d.last = { over, x, y, at: now };
    live.current.onMove(d.id, over);
  };
  const autoScroll = () => {
    const d = drag.current;
    if (!d?.active) return;
    // beside a photo, its words scroll by themselves
    const words = gridRef.current?.closest<HTMLElement>('.photowords');
    const box = words && getComputedStyle(words).overflowY === 'auto' ? words : gridRef.current?.closest<HTMLElement>('.dbody');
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
    setDragId(d.id);
    navigator.vibrate?.(10);
    requestAnimationFrame(() => requestAnimationFrame(() => drag.current && place(drag.current.x, drag.current.y)));
    d.raf = requestAnimationFrame(autoScroll);
  };
  const end = () => {
    const d = drag.current;
    if (!d) return;
    clearTimeout(d.timer);
    if (d.raf) cancelAnimationFrame(d.raf);
    drag.current = null;
    setDragId(null);
    if (d.active) live.current.onDrop?.(d.id);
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
    'data-drag': dragId === id || undefined,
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
      // dropped before the last change settled: it still goes where it was let go
      if (d?.active) place(d.x, d.y, true);
      end();
      if (still) tapped.current = { id, timer: setTimeout(tap, 150) };
    },
    onClick: tap,
    onPointerCancel: end,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return { dragId, gridRef, ghostRef, tile };
}
