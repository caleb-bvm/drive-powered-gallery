'use client';

import { useEffect } from 'react';

/** The wave that starts where something is pressed. One listener for the whole page: it serves everything with the class m-state. */
export function Ripple() {
  useEffect(() => {
    const live = new Set<HTMLElement>();
    const end = () => {
      for (const el of live) {
        el.classList.add('out');
        setTimeout(() => el.remove(), 340);
      }
      live.clear();
    };
    const start = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const host = (e.target as Element | null)?.closest?.<HTMLElement>('.m-state');
      if (!host || host.matches(':disabled, [aria-disabled="true"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const box = host.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      const rip = document.createElement('span');
      rip.className = 'm-rip';
      rip.setAttribute('aria-hidden', 'true');
      rip.style.setProperty('--x', `${x}px`);
      rip.style.setProperty('--y', `${y}px`);
      rip.style.setProperty('--d', `${2.6 * Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))}px`);
      host.append(rip);
      live.add(rip);
    };
    document.addEventListener('pointerdown', start, { passive: true });
    const ends = ['pointerup', 'pointercancel', 'dragstart'] as const;
    ends.forEach((k) => document.addEventListener(k, end, { passive: true }));
    return () => {
      document.removeEventListener('pointerdown', start);
      ends.forEach((k) => document.removeEventListener(k, end));
    };
  }, []);
  return null;
}
