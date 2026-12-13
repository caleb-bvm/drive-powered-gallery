'use client';

import { useEffect, useState } from 'react';
import type { Img } from '@/lib/content-types';
import { focusPosition } from '@/lib/site-images';
import { IconPause, IconPlay } from '@/components/icons';
import { glideToSection } from './glide';
import { SiteImage } from './SiteImage';

interface Slide {
  img: Img;
  caption: string;
}

/*
 * The hero is never taller than a 3:2 frame (see .hero in site.css), so on a
 * phone it is at least 560 px tall and the photo is drawn 840 px wide; on
 * wider screens it spans the viewport.
 */
const SIZES = '(max-width: 840px) 840px, 100vw';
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
    <section className="hero" aria-label={label}>
      {slides.map((s, n) => (
        <div
          key={s.img.src + n}
          className={`slide${n === i ? ' on' : ''}`}
          aria-hidden={n !== i}
          style={{ transformOrigin: focusPosition(s.img.focus) }}
        >
          {n < mounted && (
            <SiteImage
              img={s.img}
              alt={s.caption}
              sizes={SIZES}
              preload={n === 0}
              fetchPriority={n === 0 ? 'high' : 'low'}
              loading={n === 0 ? undefined : 'eager'}
              quality={82}
              onLoad={() => n === i && mountNext(n)}
            />
          )}
        </div>
      ))}
      <div className="herotext gut">
        <div>
          <h1>{title}</h1>
          {line && <p>{line}</p>}
          <a
            className="seework"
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
