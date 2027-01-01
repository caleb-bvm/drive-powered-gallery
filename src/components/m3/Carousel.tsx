'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SymArrowBack, SymArrowForward } from './icons';
import { springTo, tracker } from './spring';

/*
 * The uncontained carousel of Material 3: every item is as tall as the others and as
 * wide as its own photo, so none is cut. What reaches the edge folds there, always with round
 * corners and with its photo moving slower than it does, until there is nothing left of
 * it. Scrolling is the browser's own (finger, trackpad, keyboard); a mouse can also
 * drag it. Without scripts it is a plain row that scrolls.
 */

export function Carousel({
  label,
  children,
  className,
  ratios,
}: {
  label: string;
  /** One node for each item, which fills the item. What should only show on a whole one has the class "big". */
  children: React.ReactNode[];
  className?: string;
  /** The width over the height of each item. */
  ratios: number[];
}) {
  const t = useTranslations('gallery');
  const n = children.length;
  const scroller = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  /** Where each item starts, and how far it can scroll. */
  const now = useRef<{ starts: number[]; most: number }>({ starts: [], most: 0 });
  const [more, setMore] = useState({ back: false, on: false });
  const stop = useRef<(() => number) | null>(null);
  /** It is moving by itself, and to which item. */
  const running = useRef(false);
  const aim = useRef(0);
  const halt = () => {
    stop.current?.();
    running.current = false;
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let id = 0;
    let boxes: { x: number; w: number }[] = [];
    let wide = 0;
    const draw = () => {
      id = 0;
      const at = el.scrollLeft;
      boxes.forEach(({ x, w }, i) => {
        const li = items.current[i];
        if (!li) return;
        const left = Math.min(w, Math.max(0, at - x));
        const right = Math.min(w - left, Math.max(0, x + w - at - wide));
        const seen = w - left - right;
        li.style.setProperty('--left', `${left.toFixed(1)}px`);
        li.style.setProperty('--right', `${right.toFixed(1)}px`);
        li.style.setProperty('--shift', `${((left - right) / 2).toFixed(1)}px`);
        li.style.setProperty('--round', `${Math.min(28, seen / 2).toFixed(1)}px`);
        // the words leave before they would be cut
        li.style.setProperty('--big', `${Math.max(0, Math.min(1, (seen / w - 0.72) / 0.24)).toFixed(3)}`);
      });
      const { most } = now.current;
      const next = { back: at > 2, on: at < most - 2 };
      setMore((m) => (m.back === next.back && m.on === next.on ? m : next));
    };
    const measure = () => {
      wide = el.clientWidth;
      boxes = items.current.slice(0, n).map((li) => ({ x: li?.offsetLeft ?? 0, w: li?.offsetWidth ?? 0 }));
      now.current = { starts: boxes.map((b) => b.x), most: el.scrollWidth - wide };
      draw();
    };
    const on = () => (id ||= requestAnimationFrame(draw));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', on, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', on);
      cancelAnimationFrame(id);
    };
  }, [n, ratios]);

  /** The item nearest to a place. */
  const near = (x: number) => {
    const { starts, most } = now.current;
    return starts.reduce((best, s, i) => (Math.abs(Math.min(s, most) - x) < Math.abs(Math.min(starts[best], most) - x) ? i : best), 0);
  };

  const go = (i: number, velocity = 0) => {
    const el = scroller.current;
    if (!el) return;
    const { starts, most } = now.current;
    halt();
    el.style.scrollSnapType = 'none';
    running.current = true;
    aim.current = Math.max(0, Math.min(n - 1, i));
    stop.current = springTo({
      from: el.scrollLeft,
      to: Math.min(starts[aim.current], most),
      velocity,
      onMove: (v) => (el.scrollLeft = v),
      onEnd: () => {
        running.current = false;
        el.style.scrollSnapType = '';
      },
    });
  };
  /** The buttons count from where it is going, so pressing fast adds up. */
  const by = (d: number) => {
    const { starts, most } = now.current;
    const from = running.current ? aim.current : near(scroller.current?.scrollLeft ?? 0);
    // back from the end: the first step is to an item that does move it
    const last = starts.findIndex((s) => s >= most - 1);
    go(Math.min(from, last < 0 ? n - 1 : last) + d);
  };

  // a mouse drags it; fingers already scroll it
  const drag = (e: React.PointerEvent) => {
    const el = scroller.current;
    halt();
    if (!el) return;
    if (e.pointerType !== 'mouse') {
      // a finger that catches it half way has the browser's stops again
      el.style.scrollSnapType = '';
      return;
    }
    if (e.button !== 0 || now.current.most < 2) return;
    const x0 = e.clientX;
    const from = el.scrollLeft;
    const track = tracker();
    let moved = false;
    const move = (m: PointerEvent) => {
      const d = m.clientX - x0;
      if (!moved && Math.abs(d) < 6) return;
      moved = true;
      el.style.scrollSnapType = 'none';
      el.classList.add('drag');
      track.add(m.clientX);
      el.scrollLeft = from - d;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (!moved) return el.style.scrollSnapType ? go(near(el.scrollLeft)) : undefined;
      el.classList.remove('drag');
      // the click that ends a drag opens nothing
      const eat = (c: Event) => {
        c.preventDefault();
        c.stopPropagation();
      };
      el.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 60);
      const v = -track.speed();
      go(near(el.scrollLeft + v * 0.18), v);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const vars = { '--n': n, '--sum': ratios.reduce((a, r) => a + r, 0).toFixed(4), '--widest': Math.max(...ratios).toFixed(4) } as React.CSSProperties;
  return (
    <div className={`m-caro${className ? ` ${className}` : ''}`} style={vars} role="group" aria-roledescription="carousel" aria-label={label}>
      <div ref={scroller} className="view" onPointerDown={drag} onDragStart={(e) => e.preventDefault()}>
        <ul>
          {children.map((c, i) => (
            <li
              key={i}
              ref={(el) => {
                items.current[i] = el;
              }}
              style={{ '--r': ratios[i] } as React.CSSProperties}
              onFocus={(e) => {
                // the keyboard reached one that is folded: bring it whole
                const el = scroller.current;
                if (!el || !e.target.matches(':focus-visible')) return;
                const li = e.currentTarget;
                if (li.offsetLeft < el.scrollLeft - 1 || li.offsetLeft + li.offsetWidth > el.scrollLeft + el.clientWidth + 1) go(i);
              }}
            >
              {c}
            </li>
          ))}
        </ul>
      </div>
      {(more.back || more.on) && (
        <div className="ends">
          <button type="button" className="m-icon tonal m wide m-state" aria-label={t('prev')} disabled={!more.back} onClick={() => by(-1)}>
            <SymArrowBack />
          </button>
          <button type="button" className="m-icon tonal m wide m-state" aria-label={t('next')} disabled={!more.on} onClick={() => by(1)}>
            <SymArrowForward />
          </button>
        </div>
      )}
    </div>
  );
}
