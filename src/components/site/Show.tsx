'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import type { GPhoto } from '@/lib/gallery-types';
import { focusPosition } from '@/lib/site-images';
import { buildSlides, findSlide, type Slide } from '@/lib/slides';
import { IconClose, IconExpand, IconLeft, IconPause, IconPlay, IconRight, IconShrink } from '@/components/icons';
import { useHeldPage } from './motion';
import { Flash, Horizon } from './retro/Marks';
import { HeaderScene } from './stage/HeaderScene';
import type { HeaderId } from '@/lib/gallery-look';

/** How long a photo stays, in ms: slow, normal, fast. */
const PACES = [10000, 6500, 4000];
const PACE_KEY = 'mg-pace';
const TITLE_MS = 5200;
const CHAPTER_MS = 3000;
/** The last card waits this long, then the show starts over: a television can be left on. */
const END_MS = 14000;
/** The buttons leave after this long without moving the mouse, touching or pressing a key. */
const IDLE_MS = 3000;
/** A photo that takes longer than this to arrive does not hold the show. */
const PATIENCE_MS = 9000;
const LEAVE_MS = 1500;

const arrive = (photos: GPhoto[]) =>
  Promise.race([
    Promise.all(
      photos.map((p) => {
        const img = new Image();
        img.src = p.lg;
        return img.decode().catch(() => undefined);
      }),
    ),
    new Promise((r) => setTimeout(r, PATIENCE_MS)),
  ]);

const fullscreenOn = () => !!document.fullscreenElement;

/**
 * The gallery as a show, to be watched on a television: it turns on like a tube, says whose day it is,
 * announces each chapter and passes the photos by itself, whole, each tuning in to its colours.
 */
export function Show({
  photos,
  chapters,
  name,
  header,
  meta,
  title,
  label,
  onClose,
}: {
  photos: GPhoto[];
  /** Announced when their photos come together; none when only one is being shown. */
  chapters: { id: string; name: string }[];
  name: string;
  header: HeaderId;
  meta: string;
  /** What is being shown, when it is not the whole gallery. */
  title?: string;
  label: (p: GPhoto) => string;
  onClose: () => void;
}) {
  const t = useTranslations('gallery');
  useHeldPage();
  const root = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(() => window.innerWidth >= window.innerHeight);
  const slides = useMemo(() => buildSlides(photos, chapters, wide), [photos, chapters, wide]);
  const [view, setView] = useState<{ id: string; k: number; dir: 1 | -1; old: { slide: Slide; k: number } | null }>({ id: 'title', k: 0, dir: 1, old: null });
  const at = findSlide(slides, view.id);
  const slide = slides[at];
  const [paused, setPaused] = useState(false);
  const [idle, setIdle] = useState(false);
  const [full, setFull] = useState(fullscreenOn);
  const [pace, setPace] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(PACE_KEY) ?? NaN);
      return saved in PACES ? saved : 1;
    } catch {
      return 1;
    }
  });

  /* ---- moving on: the next slide shows once its photos are here ---- */
  const turn = useRef(0);
  const go = useCallback(
    async (to: number, dir: 1 | -1) => {
      const mine = ++turn.current;
      // after the last card the photos start again; the opening is only for the beginning
      const next = slides[to < 0 ? 0 : to >= slides.length ? 1 : to];
      if (next.photos.length) await arrive(next.photos);
      if (mine !== turn.current) return;
      setView((v) => ({ id: next.id, k: v.k + 1, dir, old: { slide: slides[findSlide(slides, v.id)], k: v.k } }));
    },
    [slides],
  );
  useEffect(() => () => void turn.current++, []);
  useEffect(() => {
    const id = setTimeout(() => setView((v) => (v.old ? { ...v, old: null } : v)), LEAVE_MS);
    return () => clearTimeout(id);
  }, [view.k]);
  // the one after is on its way while this one is seen
  useEffect(() => {
    slides.slice(at + 1, at + 4).forEach((s) => s.photos.forEach((p) => (new Image().src = p.lg)));
  }, [slides, at]);

  const stay =
    slide.kind === 'title' ? TITLE_MS : slide.kind === 'chapter' ? CHAPTER_MS : slide.kind === 'end' ? END_MS : PACES[pace] * (slide.photos.length > 1 ? 1.25 : 1);
  const left = useRef({ k: -1, stay: 0, ms: 0 });
  useEffect(() => {
    if (paused) return;
    // a pause keeps the time that was left; a new slide or another pace starts it again
    if (left.current.k !== view.k || left.current.stay !== stay) left.current = { k: view.k, stay, ms: stay };
    const since = performance.now();
    const id = setTimeout(() => go(at + 1, 1), left.current.ms);
    return () => {
      clearTimeout(id);
      left.current.ms = Math.max(400, left.current.ms - (performance.now() - since));
    };
  }, [view.k, stay, paused, at, go]);

  const changePace = () => {
    const n = (pace + 1) % PACES.length;
    setPace(n);
    try {
      localStorage.setItem(PACE_KEY, String(n));
    } catch {}
  };

  /* ---- the buttons come with the hand and leave with it ---- */
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => setIdle(true), IDLE_MS);
  }, []);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    // at the start they stay out of the way of the opening
    rest.current = setTimeout(() => setIdle(true), 1200);
    return () => clearTimeout(rest.current);
  }, []);

  /* ---- fullscreen ---- */
  const byButton = useRef(false);
  const toggleFull = useCallback(() => {
    if (fullscreenOn()) {
      byButton.current = true;
      document.exitFullscreen().catch(() => {});
    } else document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const onChange = () => {
      const on = fullscreenOn();
      setFull(on);
      // leaving it with Escape, or with Back on a phone, is leaving the show
      if (!on && !byButton.current) onClose();
      byButton.current = false;
    };
    const onSize = () => setWide(window.innerWidth >= window.innerHeight);
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('resize', onSize);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('resize', onSize);
    };
  }, [onClose]);

  /* the screen must not go to sleep in the middle of it */
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = await navigator.wakeLock?.request('screen');
        if (gone) l?.release();
        else lock = l ?? null;
      } catch {}
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, []);

  /* ---- keys, also those of a remote ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // the gallery behind does not hear them
      e.stopPropagation();
      wake();
      const onButton = (e.target as Element).closest?.('button');
      const k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown' || k === 'MediaTrackNext') go(at + 1, 1);
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'MediaTrackPrevious') go(at - 1, -1);
      else if (k === 'Escape') onClose();
      else if (((k === ' ' || k === 'Enter') && !onButton) || k === 'MediaPlayPause') setPaused((p) => !p);
      else if (k.toLowerCase() === 'f') toggleFull();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [at, go, onClose, toggleFull, wake]);

  /* ---- a click pauses; a finger brings the buttons, and turns the photo sideways ---- */
  const press = useRef<{ x: number; y: number } | null>(null);
  const onUp = (e: React.PointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from || (e.target as Element).closest('button')) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - from.y)) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    else if (e.pointerType === 'mouse') setPaused((p) => !p);
    else if (idle) wake();
    else setIdle(true);
  };

  const first = slide.photos[0];
  const shownNow = first ? photos.indexOf(first) + slide.photos.length : 0;
  const chapter = slide.kind === 'chapter' ? slide.name : first && (title ?? chapters.find((c) => c.id === first.chapterId)?.name);

  const layer = (s: Slide, k: number, leaving: boolean) => (
    <div key={k} className={`sl sl-${s.kind}${leaving ? ' off' : ''}`} aria-hidden={leaving || undefined} style={{ '--dir': view.dir } as CSSProperties}>
      {s.kind === 'title' && <HeaderScene kind={header} delay={0.4} />}
      {s.kind === 'title' && (
        <div className="slname">
          <p data-name className="slbig" style={{ '--len': Math.max(6, name.length) } as CSSProperties}>
            {name}
          </p>
          {meta && (
            <p className="slsay" data-words>
              {meta}
            </p>
          )}
          <p className="slsay dim" data-words>{title ? t('inChapter', { count: photos.length, chapter: title }) : t('showing', { count: photos.length })}</p>
        </div>
      )}
      {s.kind === 'chapter' && (
        <>
          <Flash className="slstar" />
          <p className="slbig" style={{ '--len': Math.max(6, s.name.length) } as CSSProperties}>
            {s.name}
          </p>
        </>
      )}
      {s.kind === 'photos' && (
        <div className={`set${s.photos.length > 1 ? ' pair' : ''}`} style={{ '--sum': s.sum } as CSSProperties}>
          {s.photos.map((p, i) => (
            <figure key={p.id} style={{ '--ar': p.w / p.h, '--i': i, '--stay': `${stay + LEAVE_MS}ms` } as CSSProperties} className={(k + i) % 2 ? 'nearer' : 'farther'}>
              <img src={p.lg} alt={label(p)} draggable={false} style={{ transformOrigin: focusPosition(p) }} />
            </figure>
          ))}
        </div>
      )}
      {s.kind === 'end' && (
        <>
          <div className="slname">
            <p className="slbig" style={{ '--len': Math.max(6, name.length) } as CSSProperties}>
              {name}
            </p>
            {meta && <p className="slsay">{meta}</p>}
            <div className="slacts">
              <button className="pill solid" onClick={() => go(0, 1)} tabIndex={leaving ? -1 : 0}>
                <IconPlay />
                <span>{t('showAgain')}</span>
              </button>
              <button className="pill" onClick={onClose} tabIndex={leaving ? -1 : 0}>
                <span>{t('showBack')}</span>
              </button>
            </div>
          </div>
          <div className="slsun">
            <Horizon />
          </div>
        </>
      )}
    </div>
  );

  return (
    <div
      ref={root}
      className={`lb show${idle ? ' idle' : ''}${paused ? ' paused' : ''}${wide ? ' wide' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t('show')}
      aria-describedby="show-keys"
      tabIndex={-1}
      onPointerMove={(e) => e.pointerType === 'mouse' && (e.movementX || e.movementY) && wake()}
      onPointerDown={(e) => (press.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={onUp}
      onPointerCancel={() => (press.current = null)}
      onDragStart={(e) => e.preventDefault()}
    >
      <p id="show-keys" className="sr">
        {t('showKeys')}
      </p>
      <div className="slides">
        {view.old && layer(view.old.slide, view.old.k, true)}
        {layer(slide, view.k, false)}
      </div>
      <div className="lbtop gut">
        <div className="lbl">
          <button className="pill lbclose" onClick={onClose}>
            <IconClose />
            <span>{t('close')}</span>
          </button>
          {shownNow > 0 && (
            <span className="count">
              <Flash />
              <span>{t('of', { n: shownNow, total: photos.length })}</span>
            </span>
          )}
        </div>
        <div className="shset">
          <button className="pill" onClick={changePace} aria-label={`${t('pace')}: ${t(`pace${pace}` as 'pace0')}`}>
            <span className="pacedots" aria-hidden="true">
              {PACES.map((_, i) => (
                <i key={i} className={i <= pace ? 'on' : ''} />
              ))}
            </span>
            <span>{t(`pace${pace}` as 'pace0')}</span>
          </button>
          {document.fullscreenEnabled && (
            <button className="arrow" onClick={toggleFull} aria-label={full ? t('fullOff') : t('fullOn')}>
              {full ? <IconShrink /> : <IconExpand />}
            </button>
          )}
        </div>
      </div>
      <div className="lbbot gut">
        <p className="lbcap">{chapter && <b key={chapter}>{chapter}</b>}</p>
        <div className="shplay" role="group" aria-label={t('show')}>
          <button className="arrow" aria-label={t('prev')} onClick={() => go(at - 1, -1)}>
            <IconLeft />
          </button>
          <button className="arrow main" aria-label={paused ? t('play') : t('pause')} onClick={() => setPaused(!paused)}>
            {paused ? <IconPlay /> : <IconPause />}
          </button>
          <button className="arrow" aria-label={t('next')} onClick={() => go(at + 1, 1)}>
            <IconRight />
          </button>
        </div>
        <span
          key={`${view.k}-${stay}`}
          className="shline"
          aria-hidden="true"
          style={{ '--from': at / slides.length, '--to': (at + 1) / slides.length, '--stay': `${stay}ms` } as CSSProperties}
        />
      </div>
      <div className="crt" aria-hidden="true">
        <i />
        <i />
        <b />
      </div>
    </div>
  );
}
