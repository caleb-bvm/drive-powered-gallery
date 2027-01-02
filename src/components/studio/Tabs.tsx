'use client';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { calm } from '@/components/m3/spring';
import { spring } from './motion';

/** Where the ground of the tab in use was, by the name of its tabs: with links, the next page draws them again. */
const last = new Map<string, { left: number; right: number; i: number; gone: number }>();

/** What comes next enters from the side of `dir`, until it has come (motion.css). */
export function from(el: Element | null | undefined, dir: number) {
  const host = el?.closest<HTMLElement>('.s-dlg, .s-page');
  if (!host || !dir) return;
  host.style.setProperty('--x', `${Math.sign(dir) * 40}px`);
  host.style.setProperty('--y', '0px');
  setTimeout(() => (host.style.removeProperty('--x'), host.style.removeProperty('--y')), 600);
}

/** The sections of a page: links or buttons with the class s-tab, aria-current or aria-pressed on the one in sight. When they don't all fit, that one comes into view. */
export function Tabs({ label, current, children }: { label: string; current: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const all = [...el.querySelectorAll<HTMLElement>('.s-tab')];
    const i = all.findIndex((x) => x.matches('[aria-pressed=true],[aria-current=page]'));
    const tab = all[i];
    if (!tab) return;
    const now = { left: tab.offsetLeft, right: tab.offsetLeft + tab.offsetWidth, i, gone: 0 };
    const was = last.get(label);
    last.set(label, now);
    // only if it was there just before: the tabs of a window opened again start where they are
    if (was && was.i !== i && performance.now() - was.gone < 100) {
      from(el, i - was.i);
      if (calm()) return () => void (now.gone = performance.now());
      // its words take the colour that goes on the ground as it arrives
      const plain = getComputedStyle(el).getPropertyValue('--md-on-surface-variant');
      if (plain) tab.animate([{ color: plain }, { color: plain, offset: 0.2 }, { offset: 0.55 }, {}], { duration: 410 });
      tab.animate([{ left: `${was.left - now.left}px`, right: `${now.right - was.right}px` }, { left: '0px', right: '0px' }], { ...spring('default'), pseudoElement: '::before' });
    }
    return () => void (now.gone = performance.now());
  }, [current, label]);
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
