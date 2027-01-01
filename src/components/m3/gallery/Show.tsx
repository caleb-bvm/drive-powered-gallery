'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { HeaderScene } from '@/components/site/stage/HeaderScene';
import type { HeaderId } from '@/lib/gallery-look';
import type { GPhoto } from '@/lib/gallery-types';
import { focusPosition } from '@/lib/site-images';
import { buildSlides, findSlide, type Slide } from '@/lib/slides';
import { SymChevronLeft, SymChevronRight, SymClose, SymFullscreen, SymFullscreenExit, SymPause, SymPlayArrow } from '../icons';
import { coverSize, shapeAt, type ShapeId } from '../shape';
import { calm } from '../spring';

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
/** The shape each photo opens with, in turns. */
const OPENS: ShapeId[] = ['cookie9', 'clover4', 'gem', 'cookie4', 'pentagon', 'clover8', 'pill', 'cookie12'];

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
 * The gallery as a show, to be watched on a television: it says whose day it is, announces
 * each chapter and passes the photos by itself, whole. Each one opens over the last as a
 * shape that grows and turns until it fills the screen.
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
  const root = useRef<HTMLDialogElement>(null);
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

  useLayoutEffect(() => {
    const d = root.current;
    if (d && !d.open) d.showModal();
    d?.focus({ preventScroll: true });
    // the page behind keeps its width without its scrollbar, and with it the visitor's place
    const html = document.documentElement;
    const was = { overflow: html.style.overflow, pad: html.style.paddingRight };
    const bar = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    if (bar) html.style.paddingRight = `${bar}px`;
    return () => {
      html.style.overflow = was.overflow;
      html.style.paddingRight = was.pad;
    };
  }, []);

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

  /* the shape that opens */
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>('.sl:not(.off)');
    if (!el || calm()) return;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const id = OPENS[view.k % OPENS.length];
    // the first one from the middle, the rest from the side they come from
    const x = view.k === 0 ? w / 2 : w * (view.dir > 0 ? 0.64 : 0.36);
    const y = h / 2;
    const a = el.animate(
      [
        { clipPath: shapeAt(id, { size: 0, x, y, turn: -70 * view.dir }) },
        { clipPath: shapeAt(id, { size: coverSize(id, w, h, x, y), x, y, turn: 20 * view.dir }) },
      ],
      { duration: view.k === 0 ? 900 : 1250, easing: 'cubic-bezier(0.45, 0, 0.1, 1)' },
    );
    return () => a.cancel();
  }, [view.k, view.dir]);

  const stay = slide.kind === 'title' ? TITLE_MS : slide.kind === 'chapter' ? CHAPTER_MS : slide.kind === 'end' ? END_MS : PACES[pace] * (slide.photos.length > 1 ? 1.25 : 1);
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
    // at the start they stay out of the way of the opening
    rest.current = setTimeout(() => setIdle(true), 1600);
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
  const chapter = slide.kind === 'photos' && first ? (title ?? chapters.find((c) => c.id === first.chapterId)?.name) : undefined;
  // the longest word fits in one line, and a long name on the screen
  const long = (s: string) => ({ '--len': Math.max(5, ...s.split(/\s+/).map((w) => w.length)), '--all': Math.max(24, s.length) }) as CSSProperties;

  const layer = (s: Slide, k: number, leaving: boolean) => (
    <div key={k} className={`sl sl-${s.kind}${leaving ? ' off' : ''}`} aria-hidden={leaving || undefined}>
      {(s.kind === 'chapter' || s.kind === 'end') && (
        <>
          <i className="deco a" aria-hidden="true" />
          <i className="deco b" aria-hidden="true" />
        </>
      )}
      {s.kind === 'title' && <HeaderScene kind={header} delay={0.6} />}
      {s.kind === 'title' && (
        <div className="card">
          <p data-name className="big" style={long(name)}>
            {name}
          </p>
          {meta && (
            <p className="line" data-words>
              {meta}
            </p>
          )}
          <p className="line" data-words>
            {title ? t('inChapter', { count: photos.length, chapter: title }) : t('showing', { count: photos.length })}
          </p>
        </div>
      )}
      {s.kind === 'chapter' && (
        <p className="big" style={long(s.name)}>
          {s.name}
        </p>
      )}
      {s.kind === 'photos' && (
        <div className={s.photos.length > 1 ? 'set pair' : 'set'} style={{ '--sum': s.sum } as CSSProperties}>
          {s.photos.map((p, i) => (
            <figure key={p.id} style={{ '--ar': p.w / p.h, '--i': i, '--stay': `${stay + LEAVE_MS}ms` } as CSSProperties} className={(k + i) % 2 ? 'nearer' : 'farther'}>
              <img src={p.lg} alt={label(p)} draggable={false} style={{ transformOrigin: focusPosition(p) }} />
            </figure>
          ))}
        </div>
      )}
      {s.kind === 'end' && (
        <div className="card">
          <p className="big" style={long(name)}>
            {name}
          </p>
          {meta && <p className="line">{meta}</p>}
          <div className="m-group">
            <button type="button" className="m-btn m m-state" onClick={() => go(0, 1)} tabIndex={leaving ? -1 : 0}>
              <SymPlayArrow fill />
              {t('showAgain')}
            </button>
            <button type="button" className="m-btn elevated m m-state" onClick={onClose} tabIndex={leaving ? -1 : 0}>
              {t('showBack')}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <dialog
      ref={root}
      // the animation of the name goes on under an .lb while the page rests
      className={`lb g-show m-dark${idle ? ' idle' : ''}${paused ? ' paused' : ''}${wide ? ' wide' : ''}`}
      aria-label={t('show')}
      aria-describedby="show-keys"
      tabIndex={-1}
      onCancel={(e) => e.preventDefault()}
      onPointerMove={(e) => e.pointerType === 'mouse' && (e.movementX || e.movementY) && wake()}
      onPointerDown={(e) => (press.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={onUp}
      onPointerCancel={() => (press.current = null)}
      onDragStart={(e) => e.preventDefault()}
    >
      <p id="show-keys" className="vh">
        {t('showKeys')}
      </p>
      <div className="slides">
        {view.old && layer(view.old.slide, view.old.k, true)}
        {layer(slide, view.k, false)}
      </div>
      <div className="over top" onFocus={wake}>
        <button type="button" className="m-icon tonal m-state" aria-label={t('close')} onClick={onClose}>
          <SymClose />
        </button>
        {shownNow > 0 && <span className="pill t-label-l em">{t('of', { n: shownNow, total: photos.length })}</span>}
        {chapter && (
          <span className="pill t-label-l em" key={chapter}>
            {chapter}
          </span>
        )}
        <button type="button" className="m-btn tonal m-state pace" onClick={changePace} aria-label={`${t('pace')}: ${t(`pace${pace}` as 'pace0')}`}>
          <span className="dots" aria-hidden="true">
            {PACES.map((_, i) => (
              <i key={i} className={i <= pace ? 'on' : ''} />
            ))}
          </span>
          {t(`pace${pace}` as 'pace0')}
        </button>
        {document.fullscreenEnabled && (
          <button type="button" className="m-icon tonal m-state" onClick={toggleFull} aria-label={full ? t('fullOff') : t('fullOn')}>
            {full ? <SymFullscreenExit /> : <SymFullscreen />}
          </button>
        )}
      </div>
      <div className="over bottom" onFocus={wake}>
        <div className="m-toolbar" role="group" aria-label={t('show')}>
          <button type="button" className="m-icon m-state" aria-label={t('prev')} onClick={() => go(at - 1, -1)}>
            <SymChevronLeft />
          </button>
          <button type="button" className="m-icon filled wide m-state main" aria-label={paused ? t('play') : t('pause')} onClick={() => setPaused(!paused)}>
            {paused ? <SymPlayArrow fill /> : <SymPause fill />}
          </button>
          <button type="button" className="m-icon m-state" aria-label={t('next')} onClick={() => go(at + 1, 1)}>
            <SymChevronRight />
          </button>
        </div>
        {/* how far the show has gone; it moves on with the time of each photo */}
        <div key={`${view.k}-${stay}`} className="far" aria-hidden="true" style={{ '--from': at / slides.length, '--to': (at + 1) / slides.length, '--stay': `${stay}ms` } as CSSProperties}>
          <span className="done" />
          <span className="left" />
        </div>
      </div>
    </dialog>
  );
}
