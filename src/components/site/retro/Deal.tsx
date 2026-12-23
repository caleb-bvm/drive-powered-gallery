'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/** A price card. It settles into its place, and its price rolls in, the first time a third of it is on screen. */
export function Deal({ n, children }: { n: number; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        el.classList.add('in');
        io.disconnect();
      },
      { threshold: 0.33 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <article ref={ref} className="tier" style={{ '--n': n } as CSSProperties}>
      {children}
    </article>
  );
}
