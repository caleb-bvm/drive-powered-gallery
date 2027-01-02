'use client';

/*
 * How things come, go and change place in the Studio. What only comes is in
 * motion.css; here is what CSS can't do by itself: a list that closes the gap
 * of what left it, and a part of a card that opens and closes at its height.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { calm } from '@/components/m3/spring';

/** One of the springs of tokens.css, for the animations started from here. */
export function spring(name: 'fast' | 'default' | 'slow'): { duration: number; easing: string } {
  const [, ms, easing] = /^\s*([\d.]+)ms\s+(linear\(.*\))\s*$/s.exec(getComputedStyle(document.documentElement).getPropertyValue(`--spring-${name}-spatial`)) ?? [];
  // a browser that doesn't know linear() would refuse the whole animation
  return ms && CSS.supports('animation-timing-function', easing) ? { duration: Number(ms), easing } : { duration: 350, easing: 'cubic-bezier(0.2, 0, 0, 1)' };
}

type Spot = [left: number, top: number, width: number, height: number];

/**
 * A list whose items glide. When `order` changes, each one goes from where it
 * was to its new place, new ones come in, and the ones that leave fade where
 * they stood. An item is its own element, so its React key is all it needs.
 */
export function useFlow(box: RefObject<HTMLElement | null>, order: string, { pick = ':scope > *', grow = false }: { /** which of its children */ pick?: string; /** they also change size with their place */ grow?: boolean } = {}) {
  const was = useRef<{ of: HTMLElement | null; at: Map<HTMLElement, Spot> }>({ of: null, at: new Map() });
  const read = useRef(() => {
    const el = box.current;
    const at = new Map<HTMLElement, Spot>();
    el?.querySelectorAll<HTMLElement>(pick).forEach((x) => {
      const own = x.offsetParent === el;
      at.set(x, [x.offsetLeft - (own ? 0 : el.offsetLeft), x.offsetTop - (own ? 0 : el.offsetTop), x.offsetWidth, x.offsetHeight]);
    });
    was.current = { of: el, at };
  });

  useLayoutEffect(() => {
    const before = was.current;
    read.current();
    const el = box.current;
    if (!el || before.of !== el || calm()) return;
    const low = window.innerHeight + 200;
    const move = spring('default');
    const { top } = el.getBoundingClientRect();
    const seen = (s: Spot) => top + s[1] < low && top + s[1] + s[3] > -200;
    for (const [x, at] of was.current.at) {
      const from = before.at.get(x);
      if (!at[2] || (from && !from[2])) continue;
      if (!from) {
        // it may have its own way of coming with the page (motion.css)
        x.style.animation = 'none';
        if (seen(at)) x.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { ...move, fill: 'backwards' });
        continue;
      }
      if (!seen(at) && !seen(from)) continue;
      // caught half way, it goes on from there
      const now = new DOMMatrix(getComputedStyle(x).transform);
      const dx = from[0] - at[0] + now.e;
      const dy = from[1] - at[1] + now.f;
      const k = grow ? (from[2] * now.a) / at[2] : 1;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(k - 1) < 0.01) continue;
      for (const a of x.getAnimations()) if (a.id === 'flow') a.cancel();
      x.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], { ...move, id: 'flow' });
    }
    // the ones that left, in a copy of the list without anything else, so they look the same
    const gone = [...before.at].filter(([x, s]) => !x.isConnected && s[2] && seen(s)).slice(0, 24);
    if (!gone.length || !el.parentElement) return;
    const shell = el.cloneNode(false) as HTMLElement;
    shell.removeAttribute('id');
    shell.setAttribute('aria-hidden', 'true');
    shell.inert = true;
    Object.assign(shell.style, { position: 'absolute', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: '0', margin: '0', padding: '0', background: 'none', overflow: 'visible', animation: 'none', pointerEvents: 'none' });
    for (const [x, [left, y, width, height]] of gone) {
      const copy = x.cloneNode(true) as HTMLElement;
      Object.assign(copy.style, { position: 'absolute', left: `${left}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, margin: '0', animation: 'none' });
      shell.append(copy);
    }
    el.parentElement.append(shell);
    shell.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'linear', fill: 'forwards' }).finished.then(
      () => shell.remove(),
      () => shell.remove(),
    );
  }, [box, order]);

  // when the page changes width, or something in one of them opens, they are somewhere else without having been moved
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => read.current());
    ro.observe(el);
    return () => ro.disconnect();
  }, [box, order]);
}

/**
 * A part of a card that is there only at times: it opens to its height, pushing
 * what is under it, and closes before it goes. Until then it keeps what it had.
 */
export function Fold({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  const [there, setThere] = useState(open);
  const box = useRef<HTMLDivElement>(null);
  const kept = useRef(children);
  if (open) kept.current = children;
  if (open && !there) setThere(true);
  const now = useRef(open);
  const going = useRef<Animation>(undefined);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || now.current === open) return;
    now.current = open;
    const done = () => void (open || setThere(false));
    if (calm()) return done();
    // the room between it and what is over it opens and closes too
    const gap = parseFloat(getComputedStyle(el.parentElement!).rowGap) || 0;
    const shut = { height: '0px', marginTop: `${-gap}px`, opacity: 0 };
    const half = going.current?.playState === 'running' ? getComputedStyle(el) : null;
    const from = half && { height: half.height, marginTop: half.marginTop, opacity: half.opacity };
    going.current?.cancel();
    const full = { height: `${el.offsetHeight}px`, marginTop: '0px', opacity: 1 };
    const a = el.animate(
      [{ ...(from ?? (open ? shut : full)), overflow: 'clip' }, { ...(open ? full : shut), overflow: 'clip' }],
      open ? spring('default') : { duration: 200, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards' },
    );
    going.current = a;
    a.onfinish = done;
  }, [open, there]);

  return there ? (
    <div ref={box} className={className ? `s-fold ${className}` : 's-fold'} inert={!open}>
      {open ? children : kept.current}
    </div>
  ) : null;
}
