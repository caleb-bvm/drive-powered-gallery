'use client';

import { useEffect, useRef, useState } from 'react';
import { calm } from '../spring';

/** The terms, each with its name, and their index, which marks the one being read: chips under the bar on phones, a list at the side on wide screens. */
export function Terms({ items, label }: { items: { name: string; text: string }[]; label: string }) {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const index = useRef<HTMLUListElement>(null);
  // what was chosen stays marked until the page is scrolled by hand, even when it can't reach the top
  const held = useRef(false);

  useEffect(() => {
    const on = () => {
      const el = list.current;
      if (!el || held.current) return;
      const box = el.getBoundingClientRect();
      // the line goes down the screen as the list goes up it, so the last ones get their turn too
      const top = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(el.children[0]).scrollMarginTop) || 0);
      const done = Math.min(1, Math.max(0, (top - box.top) / Math.max(1, box.height - (window.innerHeight - top))));
      const line = top + 24 + done * (window.innerHeight - top - 48);
      const all = [...el.children];
      const n = all.findLastIndex((x) => x.getBoundingClientRect().top <= line);
      setAt(Math.max(0, n));
    };
    const free = () => {
      held.current = false;
    };
    // a link straight to one of them
    const sent = Number(window.location.hash.slice(1)) - 1;
    if (list.current?.children[sent]) {
      held.current = true;
      setAt(sent);
    } else on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    // a press too: it may be on the scrollbar
    const hands = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    hands.forEach((k) => window.addEventListener(k, free, { passive: true }));
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      hands.forEach((k) => window.removeEventListener(k, free));
    };
  }, []);

  useEffect(() => {
    const row = index.current;
    const on = row?.children[at] as HTMLElement | undefined;
    if (row && on && row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  }, [at]);

  const go = (e: React.MouseEvent, n: number) => {
    const el = list.current?.children[n] as HTMLElement | undefined;
    if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    held.current = true;
    setAt(n);
    el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, '', `#${n + 1}`);
  };

  return (
    <>
      <nav aria-label={label}>
        <ul ref={index}>
          {items.map((x, i) => (
            <li key={i}>
              <a className="m-chip m-state" href={`#${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={(e) => go(e, i)}>
                {x.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <ol ref={list}>
        {items.map((x, i) => (
          <li key={i} id={`${i + 1}`} tabIndex={-1} className={i === at ? 'm-card on' : 'm-card'}>
            <span className="n t-title-l em" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h2 className="t-headline-s em">{x.name}</h2>
              <p className="t-lede">{x.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
