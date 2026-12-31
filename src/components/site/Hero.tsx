'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Img } from '@/lib/content-types';
import { heroFrames, type HeroPanel, type Shape } from '@/lib/hero-frames';
import { ratioOf } from '@/lib/photo-rows';
import { IconPause, IconPlay } from '@/components/icons';
import { glideToSection } from './glide';
import { SiteImage } from './SiteImage';
import { Orbit } from './retro/Marks';
import { hop } from './tube/signal';

interface Slide {
  img: Img;
  caption: string;
}

/** Same query as the phone layout in site.css. */
const TALL = '(max-width: 600px), (max-width: 900px) and (orientation: portrait)';

/** A photo covering its panel is drawn as wide as the panel, or wider when the panel's height asks for it. */
const sizesFor = (img: Img, part: number, shape: Shape) =>
  shape === 'wide' ? `max(${Math.ceil(100 * part)}vw, ${Math.ceil(100 * ratioOf(img))}vh)` : `max(100vw, ${Math.ceil(48 * ratioOf(img))}vh)`;
const EVERY_MS = 3500;
/** The home page's power-on (retro.css) hides the first photo this long, so its turn starts after it. */
const POWER_ON_MS = 1700;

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
  const frames = useMemo(() => {
    const ratios = slides.map((s) => ratioOf(s.img));
    return { wide: heroFrames(ratios, 'wide'), tall: heroFrames(ratios, 'tall') };
  }, [slides]);
  // Until the browser says which screen it is, both arrangements are in the page and CSS shows one.
  const [shape, setShape] = useState<Shape | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(TALL);
    const on = () => {
      setShape(mq.matches ? 'tall' : 'wide');
      setI(0);
      setMounted(1);
    };
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const current = frames[shape ?? 'wide'];
  const total = current.length;

  const [i, setI] = useState(0);
  // Only the first slide loads with the page; each next one loads while the current one shows.
  const [mounted, setMounted] = useState(1);
  const [playing, setPlaying] = useState(false);
  const turned = useRef(false);
  const many = total > 1;

  const mountNext = (n: number) => setMounted((m) => Math.max(m, Math.min(total, n + 2)));

  useEffect(() => {
    if (i > 0) mountNext(i);
    // the first photo is the one the page opens with
    if (i > 0 || turned.current) hop();
    turned.current ||= i > 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    if (!many || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setTimeout(() => setPlaying(true), POWER_ON_MS);
    return () => clearTimeout(id);
  }, [many]);

  useEffect(() => {
    if (!playing || !many) return;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setI((n) => {
        const next = (n + 1) % total;
        // back on the first photo: one full round, so rest here
        if (next === 0) setPlaying(false);
        return next;
      });
    }, EVERY_MS);
    return () => clearInterval(id);
  }, [playing, many, total]);

  const toggle = () => {
    if (!playing) mountNext(i);
    setPlaying((p) => !p);
  };

  const panel = ({ item, part }: HeroPanel, n: number, s: Shape) => {
    const { img, caption } = slides[item];
    return (
      <div key={item} className="hpanel" style={{ flexGrow: part }}>
        {/* lazy while both arrangements are in the page, so the hidden one never downloads */}
        <SiteImage
          img={img}
          alt={caption}
          sizes={sizesFor(img, part, s)}
          fetchPriority={n === 0 ? 'high' : 'low'}
          loading={n === 0 ? 'lazy' : 'eager'}
          quality={82}
          onLoad={() => n === i && mountNext(n)}
        />
      </div>
    );
  };
  const captions = [...new Set((current[i] ?? []).map((p) => slides[p.item].caption).filter(Boolean))].join(' · ');

  return (
    <section className="hero" aria-label={label}>
      {(['wide', 'tall'] as const)
        .filter((s) => !shape || s === shape)
        .map((s) => (
          <div key={s} className={`hslides ${s}`}>
            {frames[s].map((panels, n) => (
              <div key={n} className={`slide${n === i ? ' on' : ''}`} aria-hidden={n !== i}>
                {n < mounted && panels.map((p) => panel(p, n, s))}
              </div>
            ))}
          </div>
        ))}
      <div className="herotext gut">
        <div>
          <h1>
            {title}
            <Orbit />
          </h1>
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
            {captions}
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
