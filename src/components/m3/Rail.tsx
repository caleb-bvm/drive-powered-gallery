'use client';

/* What the shell of the site and the one of the Studio have in common: the rail and its flag, the marks of scrolling, a place, and the button that unfolds. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { SymAdd, type SymProps } from './icons';

/** Kept in the browser: whether the rail is open. The script in RailFlag reads it before the first paint. */
const RAIL = 'm3-rail';
const FLAG = `(function(d){d.classList.add('js');var o;try{o=localStorage.getItem('${RAIL}')}catch(e){}if(o?o==='open':matchMedia('(min-width:1600px)').matches)d.dataset.rail='open'})(document.documentElement)`;

export function RailFlag({ locale }: { locale: string }) {
  // changing the language draws <html> again, without what the script had put on it
  useLayoutEffect(() => {
    const d = document.documentElement;
    d.classList.add('js');
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(RAIL);
    } catch {}
    if (kept ? kept === 'open' : window.matchMedia('(min-width:1600px)').matches) d.dataset.rail = 'open';
  }, [locale]);
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FLAG }} />;
}

/** Whether the rail is open, and what opens and closes it. */
export function useRail(locale: string): [boolean, () => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(document.documentElement.dataset.rail === 'open'), [locale]);
  const moving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toggle = () => {
    const now = !open;
    setOpen(now);
    // only then does the page move over, never while it loads
    const d = document.documentElement;
    d.toggleAttribute('data-rail-moving', true);
    clearTimeout(moving.current);
    moving.current = setTimeout(() => d.removeAttribute('data-rail-moving'), 800);
    if (now) d.dataset.rail = 'open';
    else delete d.dataset.rail;
    try {
      localStorage.setItem(RAIL, now ? 'open' : 'closed');
    } catch {}
  };
  return [open, toggle];
}

/** Marks on <html>: data-scrolled once the page has moved, data-away while reading down (phones hide their bar then), data-close at the foot, which has every way to write. */
export function useScrollMarks() {
  useEffect(() => {
    const d = document.documentElement;
    let last = window.scrollY;
    const on = () => {
      const y = Math.max(0, window.scrollY);
      d.toggleAttribute('data-scrolled', y > 4);
      const foot = document.querySelector('.f-foot')?.getBoundingClientRect().top ?? Infinity;
      d.toggleAttribute('data-close', foot < window.innerHeight - 120);
      if (Math.abs(y - last) < 8) return;
      const end = y + window.innerHeight > d.scrollHeight - 120;
      d.toggleAttribute('data-away', y > last && y > 120 && !end);
      last = y;
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
}

/** One place: its icon in a pill, and its name below it or beside it. */
export function Place({ icon: Icon, on, label, short, dot }: { icon: (p: SymProps) => ReactElement; on: boolean; label: string; short?: string; dot?: boolean }) {
  return (
    <>
      <span className="pill m-state" aria-hidden="true">
        <Icon fill={on} />
        {dot && <i className="dot" />}
        <span className="beside">{label}</span>
        {/* tablets have room for one line */}
        <span className="brief">{short ?? label}</span>
      </span>
      <span className="below" aria-hidden="true">
        {short ?? label}
      </span>
      <span className="vh">{label}</span>
    </>
  );
}

/**
 * The floating button that unfolds into a few ways to go on. `item` draws each one:
 * a link with the given props, so that it can be the router's own.
 */
export function Unfold<T extends { label: string }>({ items, item, icon, words, label, labelOpen, menu, at }: { items: T[]; item: (x: T, props: { role: 'menuitem'; tabIndex: -1; className: string; style: CSSProperties; onClick: () => void }) => ReactNode; icon?: ReactNode; /** said on the button when there is room */ words: string; label: string; labelOpen: string; /** the name of the menu */ menu: string; /** it folds when this changes: the address */ at: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [at]);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      return setOpen(true);
    }
    const all = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const now = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    } else if (e.key === 'Escape') {
      setOpen(false);
      box.current?.querySelector('button')?.focus();
    } else if (e.key === 'Tab') setOpen(false);
  };
  return (
    <div ref={box} className="m3-write" data-open={open || undefined} onKeyDown={onKeyDown}>
      {open && (
        <div className="ways" role="menu" aria-label={menu}>
          {items.map((x, i) => item(x, { role: 'menuitem', tabIndex: -1, className: 'way m-state', style: { '--i': items.length - 1 - i } as CSSProperties, onClick: () => setOpen(false) }))}
        </div>
      )}
      <button type="button" className="m-fab m-state" aria-haspopup="menu" aria-expanded={open} aria-label={open ? labelOpen : label} onClick={() => setOpen((o) => !o)}>
        <span className="swap" aria-hidden="true">
          {icon ?? <SymAdd />}
          <SymAdd />
        </span>
        <span className="words" aria-hidden="true">
          {words}
        </span>
      </button>
    </div>
  );
}
