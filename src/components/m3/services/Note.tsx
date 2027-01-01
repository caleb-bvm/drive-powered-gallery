'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { SymInfo } from '../icons';

/**
 * A small "i" with a note: a rich tooltip. A mouse opens it by passing over, a finger or
 * the keyboard by pressing it, and it goes with a second press, a press elsewhere,
 * Escape or when the focus moves on. Screen readers get the note with the button.
 */
export function Note({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [below, setBelow] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    setBelow(el.getBoundingClientRect().top - (el.querySelector<HTMLElement>('.bubble')?.offsetHeight ?? 0) < bar);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <span
      className="c-note"
      ref={box}
      data-open={open || undefined}
      data-below={below || undefined}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
    >
      {/* a mouse already has it open when it presses */}
      <button type="button" className="m-icon m-state" aria-label={label} aria-describedby={id} onClick={(e) => setOpen((o) => ((e.nativeEvent as PointerEvent).pointerType === 'mouse' ? true : !o))}>
        <SymInfo />
      </button>
      <span className="bubble t-body-m" role="tooltip" id={id}>
        {text}
      </span>
    </span>
  );
}
