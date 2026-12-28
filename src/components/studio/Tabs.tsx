'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The channels of a page. When they don't all fit, the one that is on comes into sight. */
export function Tabs({ label, current, children }: { label: string; current: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current!;
    const tab = el.querySelector<HTMLElement>('[aria-pressed=true],[aria-current=page]');
    if (tab) el.scrollTo({ left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2 });
  }, [current]);
  return (
    <nav ref={box} className="tabs" aria-label={label}>
      {children}
    </nav>
  );
}
