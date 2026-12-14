'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@/i18n/navigation';
import type { Img } from '@/lib/content-types';
import type { GPhoto } from '@/lib/gallery-types';
import { isMediaSrc, mediaUrl } from '@/lib/site-images';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';
import { Viewer } from './Viewer';

export interface WallPhoto {
  img: Img;
  /** Where it comes from: a series title or a coverage name. */
  title: string;
  /** Second line: type and year, or nothing. */
  meta?: string;
}

export interface WallSeries {
  slug: string;
  title: string;
}

const VIEWER_STATE = 'mgWall';
const FIRST = 24;
const STEP = 18;
const ratioOf = (img: Img) => (img.w > 0 && img.h > 0 ? Math.min(2.4, Math.max(0.5, img.w / img.h)) : 1.5);

/**
 * The portfolio as one wall of prints: the first landscape opens the page full
 * bleed with the title on it, the rest follow in justified rows that keep each
 * photo's shape, and more develop as you scroll. Any print opens full screen.
 */
export function PortfolioWall({
  photos,
  series,
  title,
  intro,
  count,
  seriesLabel,
  openLabel,
}: {
  photos: WallPhoto[];
  series: WallSeries[];
  title: string;
  intro: string;
  count: string;
  seriesLabel: string;
  openLabel: string;
}) {
  // The lead is the first landscape; the wall keeps the rest in order.
  const leadAt = Math.max(0, photos.findIndex((p) => p.img.w >= p.img.h));
  const order = useMemo(() => (photos.length ? [photos[leadAt], ...photos.filter((_, i) => i !== leadAt)] : []), [photos, leadAt]);
  const lead = order[0];
  const rest = order.slice(1);

  const [shown, setShown] = useState(FIRST);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || shown >= rest.length) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setShown((n) => n + STEP), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, rest.length]);

  /* full screen viewer, with the phone's Back button closing it */
  const [open, setOpen] = useState<number | null>(null);
  const viewerPhotos: GPhoto[] = useMemo(
    () =>
      order.map((p, i) => ({
        id: String(i),
        name: p.title,
        chapterId: null,
        w: p.img.w || 3,
        h: p.img.h || 2,
        size: 0,
        takenAt: null,
        sm: isMediaSrc(p.img.src) ? mediaUrl(p.img.src, 960) : p.img.src,
        lg: isMediaSrc(p.img.src) ? mediaUrl(p.img.src, 2560) : p.img.src,
      })),
    [order],
  );
  const show = (i: number) => {
    try {
      if (!window.history.state?.[VIEWER_STATE]) window.history.pushState({ ...window.history.state, [VIEWER_STATE]: true }, '');
    } catch {}
    setOpen(i);
  };
  const close = useCallback(() => {
    if (window.history.state?.[VIEWER_STATE]) window.history.back();
    else setOpen(null);
  }, []);
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.[VIEWER_STATE]) setOpen(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const caption = useCallback(
    (p: GPhoto) => {
      const w = order[Number(p.id)];
      return w ? [w.title, w.meta].filter(Boolean).join(' · ') : '';
    },
    [order],
  );

  if (!lead) return null;

  return (
    <>
      <header className="wlead">
        <button className="wlead-ph" onClick={() => show(0)} aria-label={`${openLabel}: ${lead.title}`}>
          <SiteImage img={lead.img} alt="" sizes="100vw" quality={84} priority />
        </button>
        <div className="wlead-tx gut">
          <h1>{title}</h1>
          <p>
            <span className="wcount">{count}</span>
            {intro && <span>{intro}</span>}
          </p>
        </div>
      </header>

      {series.length > 0 && (
        <nav className="wseries gut" aria-label={seriesLabel}>
          <span>{seriesLabel}</span>
          <ul>
            {series.map((s) => (
              <li key={s.slug}>
                <Link href={{ pathname: '/work/[slug]', params: { slug: s.slug } }}>{s.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <ul className="wall">
        {rest.slice(0, shown).map((p, k) => {
          const r = ratioOf(p.img);
          return (
            <li key={p.img.src + k} style={{ '--r': r } as React.CSSProperties}>
              <button onClick={() => show(k + 1)} aria-label={`${openLabel}: ${p.title}`}>
                <Develop className="frame">
                  <SiteImage img={p.img} alt="" sizes={`(max-width: 640px) ${r >= 1 ? 100 : 50}vw, ${Math.round(r * 26)}vw`} quality={80} />
                </Develop>
                <span className="wcap">
                  <b>{p.title}</b>
                  {p.meta && <i>{p.meta}</i>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div ref={end} aria-hidden />

      {open !== null &&
        viewerPhotos[open] &&
        createPortal(<Viewer photos={viewerPhotos} index={open} onIndex={setOpen} onClose={close} caption={caption} label={title} />, document.body)}
    </>
  );
}
