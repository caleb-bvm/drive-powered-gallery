'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Img } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { SiteImage } from '@/components/site/SiteImage';
import { SymPause, SymPlayArrow } from '../icons';
import { coverSize, shapeAt, type ShapeId } from '../shape';
import { calm } from '../spring';
import { WavyRing } from '../Wavy';

interface Slide {
  img: Img;
  caption: string;
}

/** The shape each photo opens with, in turns. */
const OPENS: ShapeId[] = ['cookie9', 'clover4', 'gem', 'cookie12', 'pentagon', 'clover8'];

/** The stage is as wide for its height as his photos. */
const STAGE = 3 / 2;

/**
 * The opening photos, seen whole: nothing lies over them, and their words and thumbnails
 * go under. Each one opens over the last from the side of its own thumbnail, as a
 * shape that grows and turns until it fills the stage. They go through once and
 * come to rest on the first; the ring around the button is the time left of each. With
 * reduced motion nothing moves until it is asked to.
 */
export function Hero({ slides }: { slides: Slide[] }) {
  const t = useTranslations('home');
  const [at, setAt] = useState(0);
  const [under, setUnder] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  // only the first photo comes with the page; each next one loads while the one before shows
  const [ready, setReady] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const many = slides.length > 1;

  useEffect(() => {
    if (many && !calm()) setPlaying(true);
  }, [many]);

  const go = (n: number) => {
    if (n === at) return;
    setUnder(at);
    setAt(n);
    setReady((r) => Math.max(r, Math.min(slides.length, n + 2)));
  };

  useEffect(() => {
    if (under === null) return;
    const top = box.current?.querySelector<HTMLElement>('.slide.on');
    const thumb = box.current?.querySelector<HTMLElement>(`[data-n="${at}"]`);
    if (!top || !thumb || calm()) return setUnder(null);
    const h = top.getBoundingClientRect();
    const b = thumb.getBoundingClientRect();
    const x = b.left + b.width / 2 - h.left;
    // the thumbnails are under the photo: it comes up over its edge
    const y = Math.min(b.top + b.height / 2 - h.top, h.height);
    const id = OPENS[at % OPENS.length];
    const a = top.animate(
      [
        { clipPath: shapeAt(id, { size: b.width, x, y, turn: -50 }) },
        { clipPath: shapeAt(id, { size: coverSize(id, h.width, h.height, x, y), x, y, turn: 30 }) },
      ],
      { duration: 1100, easing: 'cubic-bezier(0.35, 0, 0.1, 1)' },
    );
    const img = top.querySelector('img');
    img?.animate([{ scale: '1.25' }, { scale: '1' }], { duration: 1500, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    a.finished.then(
      () => setUnder(null),
      () => {},
    );
    return () => a.cancel();
  }, [at, under]);

  const next = () => {
    const n = (at + 1) % slides.length;
    // back on the first: one round is enough
    if (n === 0) setPlaying(false);
    go(n);
  };

  // no photo yet: the shapes they will open with
  if (!slides.length)
    return (
      <div className="h-show" aria-hidden="true">
        <div className="h-stage bare">
          <i />
          <i />
          <i />
        </div>
      </div>
    );

  return (
    <div className="h-show" ref={box} role="group" aria-roledescription="carousel" aria-label={t('heroLabel')}>
      <div className="h-stage">
        {slides.map(({ img, caption }, n) => {
          // a photo wider than the stage is drawn larger than it
          const over = Math.max(1, ratioOf(img) / STAGE);
          return n < ready || n === at ? (
            <div key={n} className={n === at ? 'slide on' : n === under ? 'slide under' : 'slide'} aria-hidden={n !== at}>
              <SiteImage
                img={img}
                alt={caption}
                sizes={`(max-width: 839px) ${Math.round(100 * over)}vw, ${Math.round(62 * over)}vw`}
                loading="eager"
                fetchPriority={n === 0 ? 'high' : 'low'}
                // the first one is there from the first frame, not its blur
                decoding={n === 0 ? 'sync' : 'async'}
                quality={82}
                onLoad={() => n === at && setReady((r) => Math.max(r, Math.min(slides.length, n + 2)))}
              />
            </div>
          ) : null;
        })}
      </div>
      <div className="h-bar">
        {slides.some((s) => s.caption) && (
          <p className="cap t-title-m em" aria-live={playing ? 'off' : 'polite'}>
            {/* all in the same place, so it is as tall as the longest and nothing moves when they change */}
            {slides.map(({ caption }, n) => (
              <span key={n} className={n === at ? 'on' : undefined} aria-hidden={n !== at}>
                {caption}
              </span>
            ))}
          </p>
        )}
        {many && (
          <div className="m-toolbar pick" data-playing={playing || undefined}>
            <button type="button" className="m-icon filled play m-state" aria-label={playing ? t('pause') : t('play')} onClick={() => setPlaying((p) => !p)}>
              {playing ? <SymPause fill /> : <SymPlayArrow fill />}
              {/* the ring is the clock: when it closes, the next photo opens */}
              <span key={`${at}`} className="ring" onAnimationEnd={(e) => e.animationName === 'h-ring' && next()}>
                <WavyRing value={1} size={56} width={3} waves={14} />
              </span>
            </button>
            {slides.map(({ img, caption }, n) => (
              <button
                key={n}
                type="button"
                data-n={n}
                className="thumb"
                aria-label={caption || `${n + 1}`}
                aria-current={n === at ? 'true' : undefined}
                onClick={() => {
                  setPlaying(false);
                  go(n);
                }}
              >
                <span>
                  <SiteImage img={img} alt="" sizes="64px" quality={75} />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
