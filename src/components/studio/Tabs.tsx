'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { calm } from '@/components/m3/spring';

/** The sections of a page: links or buttons with the class s-tab, aria-current or aria-pressed on the one in sight. When they don't all fit, that one comes into view. */
export function Tabs({ label, current, children }: { label: string; current: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current!;
    const tab = el.querySelector<HTMLElement>('[aria-pressed=true],[aria-current=page]');
    if (tab) el.scrollTo({ left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2, behavior: calm() ? 'instant' : 'smooth' });
  }, [current]);
  return (
    <nav ref={box} className="s-tabs" aria-label={label}>
      {children}
    </nav>
  );
}
