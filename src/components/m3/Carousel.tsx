'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SymArrowBack, SymArrowForward } from './icons';
import { springTo, tracker } from './spring';

/*
 * The multi-browse carousel of Material 3: a few large items, one of middle size
 * and a small one, always filling the width. As it scrolls each item changes size on
 * its way through, and every one gets its turn at being large. Scrolling is the
 * browser's own (finger, trackpad, keyboard), with the sizes worked out from it; a mouse can
 * also drag it. Without scripts it is a plain row that scrolls.
 */

const SMALL = 56;

interface Plan {
  width: number;
  gap: number;
  /** Width of a large item, and how many of them there are at once. */
  large: number;
  many: number;
  mid: number;
  small: number;
  /** Turns from the first item to the last, and how far to scroll for each. */
  turns: number;
  step: number;
}

function plan(width: number, height: number, n: number, gap: number, ratio: number): Plan {
  const phone = width < 600;
  const small = phone ? 40 : SMALL;
  // how many large ones come nearest to the proportion asked for, leaving room for a middle and a small one
  const many = Math.max(1, Math.min(Math.max(1, n - 2), Math.round((width - 1.5 * small - 2 * gap) / (height * ratio + gap) - 0.5)));
  if (n <= 2) {
    const large = (width - gap * (n - 1)) / n;
    return { width, gap, large, many: n, mid: large, small: large, turns: 0, step: large };
  }
  const large = (width - gap * (many + 1) - 1.5 * small) / (many + 0.5);
  const mid = (large + small) / 2;
  return { width, gap, large, many, mid, small, turns: n - many, step: Math.max(120, large * 0.9) };
}

/** The width of every item after so many turns. */
function widths({ large, many, mid, small, turns }: Plan, n: number, p: number): number[] {
  if (turns <= 0) return Array(n).fill(large);
  const shown = many + 2;
  const start = [...Array<number>(many).fill(large), mid, small];
  const first = Math.min(Math.floor(p), n - shown);
  const out = Array<number>(n).fill(0);
  const moving = n - shown;
  if (p < moving) {
    // the first one folds away at the edge, each of the others takes the size of the one before it
    const f = p - first;
    for (let k = 0; k <= shown; k++) {
      const from = start[k] ?? 0;
      const to = k === 0 ? 0 : start[k - 1];
      out[first + k] = from + (to - from) * f;
    }
    return out;
  }
  // at the end nothing else comes: the large ones move over to the last item
  const stages = [start, [small, ...Array<number>(many).fill(large), mid], [small, mid, ...Array<number>(many).fill(large)]];
  const s = Math.min(2, p - moving);
  const at = Math.min(1, Math.floor(s));
  for (let k = 0; k < shown; k++) out[moving + k] = stages[at][k] + (stages[at + 1][k] - stages[at][k]) * (s - at);
  return out;
}

export function Carousel({
  label,
  children,
  className,
  ratio = 0.9,
}: {
  label: string;
  /** One node for each item, which fills the item. What should only show on a large one has the class "big". */
  children: React.ReactNode[];
  className?: string;
  /** The shape a large item tends to: its width over its height. */
  ratio?: number;
}) {
  const t = useTranslations('gallery');
  const n = children.length;
  const scroller = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const now = useRef<Plan | null>(null);
  const [turns, setTurns] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [at, setAt] = useState(0);
  const stop = useRef<(() => number) | null>(null);
  /** It is moving by itself, and to where. */
  const running = useRef(false);
  const aim = useRef(0);
  /** Where it was while its size changes. */
  const keep = useRef<number | null>(null);
  const latest = useRef<(turn: number) => void>(() => {});
  const halt = () => {
    stop.current?.();
    running.current = false;
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let id = 0;
    let after = 0;
    const draw = () => {
      id = 0;
      const p = now.current;
      if (!p) return;
      const turn = p.turns ? Math.max(0, Math.min(p.turns, el.scrollLeft / p.step)) : 0;
      const ws = widths(p, n, turn);
      let x = 0;
      ws.forEach((w, i) => {
        const li = items.current[i];
        if (!li) return;
        const cut = (p.large - w) / 2;
        li.style.width = `${p.large}px`;
        li.style.transform = `translateX(${(x - cut).toFixed(2)}px)`;
        li.style.clipPath = `inset(0 ${cut.toFixed(2)}px round ${Math.min(28, w / 2).toFixed(1)}px)`;
        li.style.visibility = w < 1 ? 'hidden' : '';
        li.style.setProperty('--big', `${p.large === p.small ? 1 : Math.max(0, Math.min(1, (w - p.mid) / (p.large - p.mid || 1)))}`);
        x += w + p.gap * Math.min(1, w / p.small);
      });
      setAt(Math.round(turn));
    };
    const measure = () => {
      const gap = parseFloat(getComputedStyle(el).getPropertyValue('--gap')) || 8;
      const before = keep.current ?? (now.current?.turns ? el.scrollLeft / now.current.step : 0);
      keep.current = before;
      now.current = plan(el.clientWidth, el.clientHeight, n, gap, ratio);
      setTurns(now.current.turns);
      setStep(now.current.step);
      // once the stops have their new width, or it couldn't scroll that far
      cancelAnimationFrame(after);
      after = requestAnimationFrame(() => {
        after = requestAnimationFrame(() => {
          el.scrollLeft = before * (now.current?.step ?? 0);
          keep.current = null;
          draw();
        });
        draw();
      });
    };
    const on = () => (id ||= requestAnimationFrame(draw));
    // a movement that was stopped half way by a finger goes to the nearest one
    const ended = () => {
      if (el.style.scrollSnapType && !running.current && !el.classList.contains('drag') && now.current) latest.current(Math.round(el.scrollLeft / now.current.step));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', on, { passive: true });
    el.addEventListener('scrollend', ended);
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', on);
      el.removeEventListener('scrollend', ended);
      cancelAnimationFrame(id);
      cancelAnimationFrame(after);
    };
  }, [n, ratio]);

  const go = (turn: number, velocity = 0) => {
    const el = scroller.current;
    const p = now.current;
    if (!el || !p) return;
    halt();
    el.style.scrollSnapType = 'none';
    running.current = true;
    aim.current = Math.max(0, Math.min(p.turns, turn));
    stop.current = springTo({
      from: el.scrollLeft,
      to: aim.current * p.step,
      velocity,
      onMove: (v) => (el.scrollLeft = v),
      onEnd: () => {
        running.current = false;
        el.style.scrollSnapType = '';
      },
    });
  };
  useLayoutEffect(() => {
    latest.current = go;
  });
  /** The buttons count from where it is going, so pressing fast adds up. */
  const by = (d: number) => go((running.current ? aim.current : at) + d);

  // a mouse drags it; fingers already scroll it
  const drag = (e: React.PointerEvent) => {
    const el = scroller.current;
    const p = now.current;
    halt();
    if (!el || !p || e.pointerType !== 'mouse' || e.button !== 0 || !p.turns) return;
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
      if (!moved) return el.style.scrollSnapType ? go(Math.round(el.scrollLeft / p.step)) : undefined;
      el.classList.remove('drag');
      // the click that ends a drag opens nothing
      const eat = (c: Event) => {
        c.preventDefault();
        c.stopPropagation();
      };
      el.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 60);
      const v = -track.speed();
      go(Math.round((el.scrollLeft + v * 0.18) / p.step), v);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className={`m-caro${className ? ` ${className}` : ''}`} data-on={turns === null ? undefined : ''} role="group" aria-roledescription="carousel" aria-label={label}>
      <div ref={scroller} className="view" onPointerDown={drag} onDragStart={(e) => e.preventDefault()}>
        <ul>
          {children.map((c, i) => (
            <li
              key={i}
              ref={(el) => {
                items.current[i] = el;
              }}
              onFocus={(e) => {
                // the keyboard reached one that is small: give it its turn
                const p = now.current;
                if (!p || !e.target.matches(':focus-visible')) return;
                const turn = Math.round((scroller.current?.scrollLeft ?? 0) / p.step);
                if (i < turn || i >= turn + p.many) go(Math.min(i, p.turns));
              }}
            >
              {c}
            </li>
          ))}
        </ul>
        {/* the room to scroll: one stop for each turn */}
        {turns !== null && turns > 0 && (
          <div className="stops" aria-hidden="true">
            {Array.from({ length: turns }, (_, i) => (
              <i key={i} style={{ width: step }} />
            ))}
            <i style={{ width: '100%' }} />
          </div>
        )}
      </div>
      {turns !== null && turns > 0 && (
        <div className="ends">
          <button type="button" className="m-icon tonal m wide m-state" aria-label={t('prev')} disabled={at <= 0} onClick={() => by(-1)}>
            <SymArrowBack />
          </button>
          <button type="button" className="m-icon tonal m wide m-state" aria-label={t('next')} disabled={at >= turns} onClick={() => by(1)}>
            <SymArrowForward />
          </button>
        </div>
      )}
    </div>
  );
}
