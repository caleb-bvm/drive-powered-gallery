'use client';

import { useEffect, useState } from 'react';
import type { Img } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { IconPause, IconPlay } from '@/components/icons';
import { glideToSection } from './glide';
import { SiteImage } from './SiteImage';

interface Slide {
  img: Img;
  caption: string;
}

/** Photos are shown whole: as wide as the screen, or as its full height allows. */
const sizesFor = (img: Img) => `(max-width: 600px) 100vw, min(100vw, ${Math.round(100 * ratioOf(img))}vh)`;
const EVERY_MS = 6000;

/**
 * The slideshow plays once through and comes to rest on the first photo.
 * Play starts another round; with reduced motion it never moves on its own.
 */
export function Hero({
  slides,
  title,
  line,
  label,
  seeWork,
  pause,
  play,
}: {
  slides: Slide[];
  title: string;
  line: string;
  label: string;
  seeWork: string;
  pause: string;
  play: string;
}) {
  const [i, setI] = useState(0);
  // Only the first slide loads with the page; each next one loads while the current one shows.
  const [mounted, setMounted] = useState(1);
  const [playing, setPlaying] = useState(false);
  const many = slides.length > 1;

  const mountNext = (n: number) => setMounted((m) => Math.max(m, Math.min(slides.length, n + 2)));

  useEffect(() => {
    if (i > 0) mountNext(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    if (many && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true);
  }, [many]);

  useEffect(() => {
    if (!playing || !many) return;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setI((n) => {
        const next = (n + 1) % slides.length;
        // back on the first photo: one full round, so rest here
        if (next === 0) setPlaying(false);
        return next;
      });
    }, EVERY_MS);
    return () => clearInterval(id);
  }, [playing, many, slides.length]);

  const toggle = () => {
    if (!playing) mountNext(i);
    setPlaying((p) => !p);
  };

  return (
    // the frame fits the tallest photo, so the page below never moves as they change
    <section className="hero" aria-label={label} style={{ '--r': Math.min(...slides.map((s) => ratioOf(s.img))) } as React.CSSProperties}>
      <div className="hslides">
      {slides.map((s, n) => (
        <div
          key={s.img.src + n}
          className={`slide${n === i ? ' on' : ''}`}
          aria-hidden={n !== i}
        >
          {n < mounted && (
            <SiteImage
              img={s.img}
              alt={s.caption}
              fit="contain"
              sizes={sizesFor(s.img)}
              preload={n === 0}
              fetchPriority={n === 0 ? 'high' : 'low'}
              loading={n === 0 ? undefined : 'eager'}
              quality={82}
              onLoad={() => n === i && mountNext(n)}
            />
          )}
        </div>
      ))}
      </div>
      <div className="herotext gut">
        <div>
          <h1>{title}</h1>
          {line && <p>{line}</p>}
          <a
            className="pill"
            href="#series"
            onClick={(e) => {
              e.preventDefault();
              glideToSection('series');
            }}
          >
            {seeWork} <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className="capline">
          <div className="cap" aria-live="off">
            {slides[i]?.caption}
          </div>
          {many && (
            <button className="hplay" onClick={toggle} aria-label={playing ? pause : play} aria-pressed={!playing}>
              {playing ? <IconPause /> : <IconPlay />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
