'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { formatHours, formatUsd, lineTotal, parseUsd, sumHours, type Lang } from '@/lib/pricing';
import { bi, type QuoteLine } from '@/lib/sales-types';
import { travelLinePlace } from '@/lib/travel';
import { SymArrowDownward, SymArrowUpward, SymDelete, SymDragIndicator, SymKeyboardArrowDown } from '@/components/m3/icons';
import { Both, Num, Text } from './form';

/** A line while it is being edited: the price stays as typed text. */
export interface Row extends QuoteLine {
  key: number;
  price: string;
  /** "From" price (photobook): the real price and a description are typed per quote. */
  fromCents: number | null;
  open: boolean;
}

export const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** A line whose price can't be saved yet. */
export const isBad = (r: Row) => {
  const cents = parseUsd(r.price);
  return cents === null || (r.fromCents !== null && cents < r.fromCents);
};

/**
 * The lines of a quote. Each is a row that opens to edit its words. On a
 * computer its quantity and price are always at hand, and it is dragged to its
 * place by its handle; on a phone everything but its name and total waits inside.
 */
export function QuoteLines({ rows, lang, onChange, onMove, onRemove }: { rows: Row[]; lang: Lang; onChange: (key: number, patch: Partial<Row>) => void; onMove: (key: number, dir: -1 | 1) => void; onRemove: (key: number) => void }) {
  const box = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const live = useRef({ rows, onMove });
  live.current = { rows, onMove };

  // each one slides to its new place when the order changes
  const was = useRef(new Map<string, number>());
  const order = rows.map((r) => r.key).join();
  const before = useRef(order);
  useLayoutEffect(() => {
    const now = new Map<string, number>();
    const slide = before.current !== order && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.current?.querySelectorAll<HTMLElement>(':scope > li').forEach((li) => {
      const from = was.current.get(li.dataset.key!);
      now.set(li.dataset.key!, li.offsetTop);
      if (slide && from !== undefined && from !== li.offsetTop) li.animate([{ translate: `0 ${from - li.offsetTop}px` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    });
    was.current = now;
    before.current = order;
  });

  /** Held by its handle, it changes places with the one above or below as the pointer passes the middle of it. */
  const drag = (e: React.PointerEvent, key: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    let y = e.clientY;
    let raf = 0;
    setHeld(key);
    const tick = () => {
      const edge = 96;
      const v = y < edge ? y - edge : y > window.innerHeight - edge ? y - window.innerHeight + edge : 0;
      if (v) window.scrollBy(0, v / 6);
      const at = live.current.rows.findIndex((r) => r.key === key);
      const middle = (i: number) => {
        const r = box.current?.children[i]?.getBoundingClientRect();
        return r && r.top + r.height / 2;
      };
      const up = middle(at - 1);
      const down = middle(at + 1);
      if (up !== undefined && y < up) live.current.onMove(key, -1);
      else if (down !== undefined && y > down) live.current.onMove(key, 1);
      raf = requestAnimationFrame(tick);
    };
    const move = (m: PointerEvent) => (y = m.clientY);
    const end = () => {
      cancelAnimationFrame(raf);
      setHeld(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    raf = requestAnimationFrame(tick);
  };

  return (
    <ol ref={box} className="sa-lines">
      {rows.map((r, i) => {
        const cents = parseUsd(r.price);
        const h = sumHours(r.parts) * (r.qty || 0);
        const disc = r.kind === 'discount';
        const low = r.fromCents !== null && isBad(r);
        const set = (patch: Partial<Row>) => onChange(r.key, patch);
        const toggle = () => set({ open: !r.open });
        const name = bi(r.nameEs, r.nameEn, lang);
        const about = disc ? 'Discount' : h > 0 ? `${formatHours(h, 'en')} h of work` : travelLinePlace(r.serviceId) ? 'Travel' : 'No hours';
        return (
          <li key={r.key} data-key={r.key} data-held={held === r.key || undefined} className={`s-fields sa-line${r.open ? ' open' : ''}${isBad(r) ? ' bad' : ''}`}>
            <div className="s-f sa-name">
              <span
                className="sa-grip"
                role="button"
                tabIndex={0}
                aria-label={`Move ${name || 'this line'}: drag it, or use the up and down arrows`}
                onPointerDown={(e) => drag(e, r.key)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  onMove(r.key, e.key === 'ArrowUp' ? -1 : 1);
                }}
              >
                <SymDragIndicator />
              </span>
              <button type="button" aria-expanded={r.open} onClick={toggle}>
                <b>{name || (disc ? 'Discount' : 'New line')}</b>
                <small>
                  {!disc && r.qty !== 1 && cents !== null && (
                    <span className="sa-times">
                      {r.qty} × {formatUsd(cents)},{' '}
                    </span>
                  )}
                  {about}
                </small>
              </button>
            </div>
            {!disc && <Num label="Quantity" step={r.unit === 'each' ? 1 : 0.5} value={r.qty} onChange={(n) => set({ qty: n ?? 0 })} />}
            <Text
              size="s"
              label={disc ? 'Amount' : 'Price'}
              prefix="$"
              inputMode="decimal"
              autoComplete="off"
              value={r.price}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(price) => set({ price })}
              placeholder={r.fromCents ? `from ${money(r.fromCents)}` : '0'}
              bad={low ? (r.fromCents ? `From ${formatUsd(r.fromCents)}: type the real price.` : 'Type its price.') : cents === null && r.price !== '' && 'Write a number.'}
            />
            <button type="button" className="s-f sa-sum" tabIndex={-1} aria-hidden="true" onClick={toggle}>
              <output>{cents === null ? '—' : `${disc ? '−' : ''}${formatUsd(Math.abs(lineTotal({ kind: r.kind, qty: disc ? 1 : r.qty, unitCents: cents })))}`}</output>
              <SymKeyboardArrowDown />
            </button>
            {r.open && (
              <div className="sa-more">
                <Both label={disc ? 'Reason' : 'Name'} maxLength={120} eg={disc ? 'Descuento por segundo evento' : 'Hora extra de cobertura'} v={{ es: r.nameEs, en: r.nameEn }} on={(v) => set({ nameEs: v.es, nameEn: v.en })} />
                <Both label="Description" area eg="Cobertura de la ceremonia y la recepción." maxLength={600} v={{ es: r.descEs, en: r.descEn }} on={(v) => set({ descEs: v.es, descEn: v.en })} />
                {!disc && <Both label="What it includes" hint="One thing on each line." area maxLength={1500} v={{ es: r.includesEs, en: r.includesEn }} on={(v) => set({ includesEs: v.es, includesEn: v.en })} />}
                <div className="s-f full s-acts">
                  <button type="button" className="m-icon tonal m-state" aria-label="Move up" disabled={i === 0} onClick={() => onMove(r.key, -1)}>
                    <SymArrowUpward />
                  </button>
                  <button type="button" className="m-icon tonal m-state" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => onMove(r.key, 1)}>
                    <SymArrowDownward />
                  </button>
                  <button type="button" className="m-btn text m-state" onClick={() => onRemove(r.key)}>
                    <SymDelete />
                    Remove line
                  </button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
