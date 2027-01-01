'use client';

import { useEffect, useRef, useState } from 'react';
import { springTo, tracker } from './spring';

/**
 * A sheet from the bottom on phones, which a finger can pull down, and a dialog in
 * the middle on wider screens. It is a native <dialog>: focus stays inside, Escape and
 * a touch outside close it, and focus goes back to what opened it.
 */
export function Sheet({ open, onClose, label, children, className }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      d.classList.remove('closing');
      if (!d.open) d.showModal();
      return;
    }
    if (!d.open) return setThere(false);
    d.classList.add('closing');
    const id = setTimeout(
      () => {
        d.close();
        setThere(false);
      },
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 190,
    );
    return () => clearTimeout(id);
  }, [open, there]);

  // pulled down from its handle
  const pull = (e: React.PointerEvent) => {
    const el = sheet.current;
    if (!el) return;
    const y0 = e.clientY;
    const t = tracker();
    (e.target as Element).setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      const y = Math.max(0, m.clientY - y0);
      t.add(y);
      el.style.transform = `translateY(${y}px)`;
    };
    const up = (m: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const y = Math.max(0, m.clientY - y0);
      if (y > el.offsetHeight * 0.35 || t.speed() > 700) return onClose();
      springTo({ from: y, to: 0, velocity: t.speed(), onMove: (v) => (el.style.transform = `translateY(${v}px)`), onEnd: () => (el.style.transform = '') });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  if (!there) return null;
  return (
    <dialog
      ref={ref}
      className="m-dialog"
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={sheet} className={className ? `m-sheet ${className}` : 'm-sheet'}>
        <div className="grab" onPointerDown={pull} />
        <div className="in">{children}</div>
      </div>
    </dialog>
  );
}
