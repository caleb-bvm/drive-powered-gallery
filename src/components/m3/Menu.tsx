'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * A button that opens a menu beside it. The children of the menu are its items:
 * buttons or links with role="menuitem" (or menuitemradio with aria-checked).
 * Arrows, Home, End and Escape work as in any menu; choosing closes it.
 */
export function Menu({
  label,
  className,
  button,
  children,
  up,
  start,
}: {
  label: string;
  /** Classes of the button. */
  className: string;
  /** What is inside the button. */
  button: React.ReactNode;
  children: React.ReactNode;
  /** Opens upwards, for a button at the bottom of the screen. */
  up?: boolean;
  /** Lines up with the start of the button; otherwise with its end. */
  start?: boolean;
}) {
  const [open, setOpen] = useState(false);
  /** Still there while it leaves. */
  const [there, setThere] = useState(false);
  if (open && !there) setThere(true);
  useEffect(() => {
    if (open || !there) return;
    const t = setTimeout(() => setThere(false), 120);
    return () => clearTimeout(t);
  }, [open, there]);
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const items = () => [...(box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])];

  useEffect(() => {
    if (!open) return;
    (items().find((x) => x.getAttribute('aria-checked') === 'true') ?? items()[0])?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    // a press inside a frame isn't heard here, but it takes the keyboard with it
    const into = () => document.activeElement?.tagName === 'IFRAME' && setOpen(false);
    document.addEventListener('pointerdown', out);
    window.addEventListener('blur', into);
    return () => {
      document.removeEventListener('pointerdown', out);
      window.removeEventListener('blur', into);
    };
  }, [open]);

  const close = (focus = true) => {
    setOpen(false);
    if (focus) box.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus({ preventScroll: true });
  };

  return (
    <span
      ref={box}
      style={{ position: 'relative', display: 'inline-flex' }}
      onKeyDown={(e) => {
        if (!open) return;
        const all = items();
        const at = all.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
        if (to !== undefined) {
          e.preventDefault();
          all[(to + all.length) % all.length]?.focus();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
        } else if (e.key === 'Tab') close(false);
      }}
    >
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={label} onClick={() => setOpen((o) => !o)}>
        {button}
      </button>
      {there && (
        <span
          id={id}
          role="menu"
          aria-label={label}
          className={open ? 'm-menu' : 'm-menu out'}
          inert={!open}
          style={
            {
              [up ? 'bottom' : 'top']: 'calc(100% + 8px)',
              [start ? 'left' : 'right']: 0,
              '--from': `${up ? 'bottom' : 'top'} ${start ? 'left' : 'right'}`,
            } as React.CSSProperties
          }
          onClick={(e) => (e.target as Element).closest('[role^="menuitem"]') && close()}
        >
          {children}
        </span>
      )}
    </span>
  );
}
