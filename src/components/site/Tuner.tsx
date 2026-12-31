'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { NAV_HREF, navKeyFor, type NavKey } from './nav';
import { useNavLink } from './Rail';

/** The pages in the order of the home page, which passes by all of them. */
const STATIONS: NavKey[] = ['home', 'work', 'services', 'about', 'contact'];
const HOME = ['home', 'series', 'services', 'about', 'contact'];

/**
 * The dial on the television's case. Its needle rests on the page that is on, moves on as
 * the page is read and ends on Contact, which closes every page. The rail is the way around
 * the site for keyboards and screen readers, so this one stays out of theirs.
 */
export function Tuner() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const nav = useNavLink();
  const needle = useRef<HTMLElement>(null);
  const [on, setOn] = useState(-1);
  const away = pathname === '/gallery/[id]' || pathname.startsWith('/quote');

  useEffect(() => {
    if (away) return;
    const key = navKeyFor(pathname);
    // access and terms are not on the scale: the needle waits before it
    const own = key ? STATIONS.indexOf(key) : -0.4;
    let raf = 0;
    const place = () => {
      raf = 0;
      const [y, vh] = [window.scrollY, window.innerHeight];
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const top = (id: string) => {
        const el = document.getElementById(id);
        return el ? el.getBoundingClientRect().top + y : null;
      };
      let at = own;
      if (key === 'home') {
        // from one section to the next
        const stops = HOME.map((id, i) => [i ? top(id) : 0, i] as const).filter((s): s is [number, number] => s[0] !== null);
        const eye = y + vh * 0.35 * Math.min(1, y / (vh * 0.5));
        const n = stops.findLastIndex(([s]) => s <= eye);
        const [from, to] = [stops[Math.max(0, n)], stops[n + 1]];
        at = to ? from[1] + ((eye - from[0]) / (to[0] - from[0])) * (to[1] - from[1]) : from[1];
      } else {
        const foot = top('contact');
        if (foot !== null) {
          const starts = Math.min(foot - vh, max - vh * 0.5);
          // a little further with each screen read, then all the way as the end comes in
          at = own + 0.3 * Math.min(1, y / Math.max(1, starts));
          const p = Math.min(1, Math.max(0, (y - starts) / Math.max(1, Math.min(vh * 0.6, max - starts))));
          at += (4 - at) * p * p * (3 - 2 * p);
        }
      }
      needle.current?.style.setProperty('--at', at.toFixed(3));
      setOn(at < -0.2 ? -1 : Math.round(at));
    };
    const soon = () => (raf ||= requestAnimationFrame(place));
    place();
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
    };
  }, [pathname, away]);

  if (away) return null;
  return (
    <div className="tuner" aria-hidden="true">
      {STATIONS.map((k, i) => {
        const same = { className: on === i ? 'on' : undefined, tabIndex: -1, onClick: nav.onClick(k) };
        return k === 'contact' ? (
          <a key={k} href="#contact" {...same}>
            {t(k)}
          </a>
        ) : (
          <Link key={k} href={NAV_HREF[k]} {...same}>
            {t(k)}
          </Link>
        );
      })}
      <b ref={needle} />
    </div>
  );
}
