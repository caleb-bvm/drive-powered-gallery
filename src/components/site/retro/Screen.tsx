'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { outline } from '../tube/shape';
import { arrive, leave } from '../tube/signal';

/** Shapes the case before the first paint; the page is drawn on a server that doesn't know the window. */
const FIRST = `{const s=document.currentScript.parentNode,r=s.querySelector('i').getBoundingClientRect();s.querySelector('path').setAttribute('d',(${outline})(r.width,r.height,r.top).d)}`;

/** A press on a link to another page of the site. */
function goesAway(e: MouseEvent) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return false;
  const to = new URL(a.href, window.location.href);
  return to.origin === window.location.origin && to.pathname !== window.location.pathname && !to.pathname.startsWith('/api/');
}

/**
 * The television every public page is seen through: the case with its hole, drawn here,
 * and its light (tube/light.ts) on top. Only quotes stay clear of it; an open photo covers it.
 */
export function Screen() {
  const pathname = usePathname();
  const away = pathname.startsWith('/quote');
  const hole = useRef<HTMLElement>(null);
  const path = useRef<SVGPathElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const el = hole.current;
    if (!el) return;
    const shape = () => {
      const r = el.getBoundingClientRect();
      path.current?.setAttribute('d', outline(r.width, r.height, r.top).d);
    };
    shape();
    const size = new ResizeObserver(shape);
    size.observe(el);
    return () => size.disconnect();
  }, [away]);

  useEffect(() => {
    if (away || !canvas.current || !hole.current) return;
    const [c, h] = [canvas.current, hole.current];
    let off: (() => void) | undefined;
    let gone = false;
    import('../tube/light').then((m) => !gone && (off = m.lightUp(c, h)), () => {});
    return () => {
      gone = true;
      off?.();
    };
  }, [away]);

  // each page is a channel: static from the press until the page is here
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else arrive();
  }, [pathname]);
  useEffect(() => {
    const press = (e: MouseEvent) => goesAway(e) && leave();
    document.addEventListener('click', press, true);
    return () => document.removeEventListener('click', press, true);
  }, []);

  if (away) return null;
  return (
    <div className="screen" aria-hidden="true">
      <i ref={hole} />
      <svg>
        <path ref={path} fillRule="evenodd" suppressHydrationWarning />
      </svg>
      <canvas ref={canvas} />
      {/* as plain text in the browser it is only data, like JsFlag */}
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FIRST }} />
    </div>
  );
}
