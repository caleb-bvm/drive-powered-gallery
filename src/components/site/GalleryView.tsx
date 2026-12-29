'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { GalleryData, GPhoto } from '@/lib/gallery-types';
import { splitParts } from '@/lib/zipparts';
import { sortForClient, type ClientSort } from '@/lib/photo-order';
import { justify } from '@/lib/justify';
import { focusPosition } from '@/lib/site-images';
import { leaveGallery } from '@/app/[locale]/gallery/actions';
import { IconCheck, IconClose, IconDown, IconHeart, IconLarge, IconLeave, IconSelect, IconShow, IconSmall, IconSort } from '@/components/icons';
import { Flash } from './retro/Marks';
import { HeaderScene } from './stage/HeaderScene';
import { FLASH_FLAG } from './AccessView';
import { Viewer } from './Viewer';
import { flyBack, lift, useFlow } from './motion';
import { Show } from './Show';
import { useTyping } from './useTyping';

/** Marks the history entry pushed while the viewer is open, so Back closes it. */
const VIEWER_STATE = 'mgViewer';
/** The same for the show. */
const SHOW_STATE = 'mgShow';
const LONG_PRESS_MS = 450;
/** The client's sort choice, kept on their device only. */
const SORT_KEY = 'mg-sort';
const SORTS: ClientSort[] = ['album', 'taken', 'name'];
/** Row height of the justified grid: desktop (it grows with the page), phones (two or so per row). */
const rowHeight = (w: number) => Math.min(420, Math.max(260, w * 0.15));
const ROW_H_PHONE = 170;
/** What the size slider multiplies that height by; the middle stop leaves it as it is. */
const SIZES = [0.55, 0.75, 1, 1.4, 2.1];
const SIZE_KEY = 'mg-size';
const SIZE_DEFAULT = 2;
/** Past this length the small preview (640px) would look soft, so the tile takes the large one. */
const SM_MAX = 760;
const PHONE = 600;
/** The buttons over the photos grow with the chosen size, alike in every photo; only a very narrow one gets smaller ones, so two always fit. */
const buttonSize = (target: number, phone: boolean, w: number) => Math.round(Math.min(w * 0.36, phone ? 40 : 46, Math.max(28, target * (phone ? 0.2 : 0.15))));
const human = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : `${Math.max(0.1, b / 1024 ** 2).toFixed(0)} MB`);

const NONE: GalleryData['chapters'] = [];

function startDownload(href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.rel = 'noopener';
  a.download = '';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** As in the site's rail: the words show beside the button on hover, and under it in the phone dock. */
function RailLabel({ label, hint }: { label: string; hint: string }) {
  return (
    <>
      <span className="rl" aria-hidden="true">
        {label}
      </span>
      <span className="tip" aria-hidden="true">
        <b>{label}</b>
        <small>{hint}</small>
      </span>
    </>
  );
}

export function GalleryView({ data }: { data: GalleryData }) {
  const t = useTranslations('gallery');
  const locale = useLocale();
  const format = useFormatter();
  const typing = useTyping();
  const [filter, setFilter] = useState<string>('all');
  const hasDates = useMemo(() => data.photos.some((p) => p.takenAt), [data.photos]);
  const sorts = SORTS.filter((s) => s !== 'taken' || hasDates);
  const [sortBy, setSortBy] = useState<ClientSort>('album');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SORT_KEY) as ClientSort | null;
      if (saved && sorts.includes(saved)) setSortBy(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const changeSort = (s: ClientSort) => {
    hold();
    setSortBy(s);
    try {
      if (s === 'album') localStorage.removeItem(SORT_KEY);
      else localStorage.setItem(SORT_KEY, s);
    } catch {}
  };
  const [size, setSize] = useState(SIZE_DEFAULT);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(SIZE_KEY) ?? NaN);
      if (saved in SIZES) setSize(saved);
    } catch {}
  }, []);
  const changeSize = (n: number) => {
    hold();
    setSize(n);
    try {
      if (n === SIZE_DEFAULT) localStorage.removeItem(SIZE_KEY);
      else localStorage.setItem(SIZE_KEY, String(n));
    } catch {}
  };
  const [favs, setFavs] = useState<Set<string>>(() => new Set(data.favourites));
  const [lb, setLb] = useState<number | null>(null);
  const [zip, setZip] = useState<null | 'all' | 'favs' | 'sel'>(null);
  const [menu, setMenu] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const [gridW, setGridW] = useState(0);
  const [gap, setGap] = useState(0);
  const [phone, setPhone] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const anchor = useRef<number | null>(null);
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; fired: boolean; touch: boolean }>({ x: 0, y: 0, fired: false, touch: false });
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gridRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const [settle] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      return sessionStorage.getItem(FLASH_FLAG);
    } catch {
      return null;
    }
  });
  const canDownload = data.role === 'client';
  const chapterName = useCallback((id: string | null) => data.chapters.find((c) => c.id === id)?.name ?? '', [data.chapters]);

  const sorted = useMemo(() => sortForClient(data.photos, sortBy), [data.photos, sortBy]);
  const shown = useMemo(
    () => sorted.filter((p) => (filter === 'all' ? true : filter === 'favs' ? favs.has(p.id) : p.chapterId === filter)),
    [sorted, filter, favs],
  );

  const say = (s: string) => {
    setToast(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 1800);
  };

  /* the justified grid follows the width of the page */
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      const cs = getComputedStyle(grid);
      // The exact width: clientWidth is rounded, and on phones whose width isn't a whole number the row came out a hair too wide, so its last photo dropped to the next one.
      setGridW(Math.floor(parseFloat(cs.width) - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)));
      setGap(parseFloat(cs.columnGap) || 0); // the same gap the CSS draws, or rows would wrap
      setPhone(window.innerWidth <= PHONE);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    return () => ro.disconnect();
  }, []);
  const baseH = phone ? ROW_H_PHONE : rowHeight(gridW);
  const targetH = baseH * SIZES[size];
  const boxes = useMemo(
    () => (gridW ? justify(shown, gridW, targetH, gap, Math.max(baseH, targetH) * 2.4) : []),
    [shown, gridW, gap, baseH, targetH],
  );

  /* size, order and chapter changes: the photos travel to their new place */
  const hold = useFlow(gridRef, boxes);
  const show = (f: string) => {
    if (f === filter) return;
    hold();
    setFilter(f);
  };
  // the photos the flash of the entrance shows at once
  const [first] = useState(() => new Set(settle ? data.photos.slice(0, 12).map((p) => p.id) : []));

  /* the ring hugs the name: how much of its box the longest line leaves empty */
  useLayoutEffect(() => {
    const h = nameRef.current;
    if (!h?.firstChild) return;
    const fit = () => {
      const r = document.createRange();
      r.selectNodeContents(h.firstChild!);
      const right = Math.max(...[...r.getClientRects()].map((b) => b.right));
      const box = h.getBoundingClientRect();
      // a scaled page (the flash) would give scaled sizes
      const k = h.offsetWidth ? box.width / h.offsetWidth : 1;
      h.style.setProperty('--slack', `${Math.max(0, Math.round((box.right - right) / (k || 1)))}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [data.name]);

  /* the filter bar steps away while scrolling down and comes back on the way up */
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setBarHidden(y > last && y > 280);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.sortmenu')) setMenu(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [menu]);

  /* develop tiles as they scroll into view */
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          const d = Number(el.dataset.n ?? 0) % 6;
          setTimeout(() => el.classList.add('in'), d * 120);
          io.unobserve(el);
        }),
      { rootMargin: '0px 0px -5% 0px' },
    );
    grid.querySelectorAll('.tile:not(.in)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [shown]);

  /* arriving through the camera flash: start overexposed, let the light fall away */
  useLayoutEffect(() => {
    try {
      sessionStorage.removeItem(FLASH_FLAG);
    } catch {}
    if (settle !== 'flash') return;
    const f = flashRef.current;
    const wash = f?.querySelector('.wash') as HTMLElement | null;
    const vh = window.innerHeight;
    let p = 0;
    gridRef.current?.querySelectorAll<HTMLElement>('.tile').forEach((tile) => {
      if (tile.getBoundingClientRect().top < vh) {
        tile.style.setProperty('--p', String(p++));
        tile.classList.add('in', 'pop');
      }
    });
    mainRef.current?.animate(
      [
        { filter: 'brightness(2.4) contrast(.7) grayscale(1)', transform: 'scale(1.04)' },
        { filter: 'brightness(1.3) contrast(.95) grayscale(.3)', offset: 0.45 },
        { filter: 'none', transform: 'none' },
      ],
      { duration: 1500, easing: 'cubic-bezier(.2,.6,.2,1)' },
    );
    const out = wash?.animate([{ opacity: 1 }, { opacity: 0.85, offset: 0.15 }, { opacity: 0 }], { duration: 1200, easing: 'ease-out', fill: 'forwards' });
    if (out) out.onfinish = () => f && (f.hidden = true);
    setTimeout(() => gridRef.current?.querySelectorAll('.tile.pop').forEach((el) => el.classList.remove('pop')), 3200);
  }, [settle]);

  const toggleFav = async (id: string) => {
    const on = !favs.has(id);
    if (filter === 'favs') hold();
    setFavs((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    say(on ? t('added') : t('removed'));
    const r = await fetch(`/api/gallery/favourites?g=${data.id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ photoId: id, on }),
    }).catch(() => null);
    if (!r?.ok) {
      setFavs((s) => {
        const n = new Set(s);
        if (on) n.delete(id);
        else n.add(id);
        return n;
      });
    }
  };

  /** Heart or un-heart many photos in one go (the selection). */
  const favMany = async (ids: string[], on: boolean) => {
    if (!ids.length) return;
    const before = favs;
    if (filter === 'favs') hold();
    setFavs((s) => {
      const n = new Set(s);
      ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
      return n;
    });
    say(on ? t('favSelDone', { count: ids.length }) : t('unfavSelDone', { count: ids.length }));
    const r = await fetch(`/api/gallery/favourites?g=${data.id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ photoIds: ids, on }),
    }).catch(() => null);
    if (!r?.ok) {
      setFavs(before);
      say(t('saveFailed'));
    }
  };

  const downloadOne = (p: GPhoto) => {
    startDownload(`/api/gallery/photos/${p.id}/original?g=${data.id}`);
    say(t('singleStarted'));
  };

  /* viewer: opening it adds a history entry, so the phone's Back button closes it */
  const openAt = (n: number) => {
    try {
      if (!window.history.state?.[VIEWER_STATE]) {
        // closing goes back in history: the page must stay at the photo, not where the browser remembers it
        window.history.scrollRestoration = 'manual';
        window.history.pushState({ ...window.history.state, [VIEWER_STATE]: true }, '');
      }
    } catch {}
    setLb(n);
  };
  const tileOf = useCallback((n: number) => gridRef.current?.querySelector<HTMLElement>(`.tile[data-n="${n}"]`) ?? null, []);
  const openNow = useRef<number | null>(null);
  useEffect(() => {
    openNow.current = lb;
  }, [lb]);
  // however it closes (button, Escape, a swipe or Back), the photo goes back to its place
  const shut = useCallback(() => {
    if (openNow.current !== null) flyBack(document.querySelector('.lb'), tileOf(openNow.current));
    openNow.current = null;
    setLb(null);
    // once the step back is over, reloads remember the place again
    setTimeout(() => {
      if (!window.history.state?.[VIEWER_STATE]) window.history.scrollRestoration = 'auto';
    }, 300);
  }, [tileOf]);
  const closeViewer = useCallback(() => {
    if (window.history.state?.[VIEWER_STATE]) window.history.back();
    else shut();
  }, [shut]);
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.[VIEWER_STATE]) shut();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [shut]);
  useEffect(() => {
    if (lb !== null && !shown[lb]) {
      if (shown.length) setLb(Math.min(lb, shown.length - 1));
      else closeViewer();
    }
  }, [lb, shown, closeViewer]);

  /* the show plays what is on the page: the whole gallery, a chapter or the favourites */
  const [playing, setPlaying] = useState<GPhoto[] | null>(null);
  const place = useRef(0);
  const openShow = () => {
    exitSel();
    place.current = window.scrollY;
    // it must be asked for right in the click; iPhones don't have it, and there it fills the window
    document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      window.history.scrollRestoration = 'manual';
      window.history.pushState({ ...window.history.state, [SHOW_STATE]: true }, '');
    } catch {}
    setPlaying(shown);
  };
  const closeShow = useCallback(() => {
    if (window.history.state?.[SHOW_STATE]) window.history.back();
    else setPlaying(null);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const onPop = () => {
      if (window.history.state?.[SHOW_STATE]) return;
      lift(600);
      setPlaying(null);
      // the window had another size: once it is back, so is the visitor's place
      const back = () => window.scrollTo({ top: place.current, behavior: 'instant' });
      const settle = () => {
        requestAnimationFrame(() => requestAnimationFrame(back));
        setTimeout(() => {
          back();
          window.history.scrollRestoration = 'auto';
        }, 300);
      };
      if (document.fullscreenElement) document.exitFullscreen().then(settle, settle);
      else settle();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [playing]);

  /* selection */
  const toggleSel = useCallback((id: string) => {
    setSelecting(true);
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);
  const pickTile = (n: number, range: boolean) => {
    const id = shown[n].id;
    if (range && anchor.current !== null && shown[anchor.current]) {
      const [a, b] = [Math.min(anchor.current, n), Math.max(anchor.current, n)];
      const on = !sel.has(id);
      setSel((s) => {
        const next = new Set(s);
        shown.slice(a, b + 1).forEach((p) => (on ? next.add(p.id) : next.delete(p.id)));
        return next;
      });
    } else toggleSel(id);
    anchor.current = n;
  };
  const exitSel = () => {
    setSelecting(false);
    setSel(new Set());
    anchor.current = null;
  };
  const picked = useMemo(() => data.photos.filter((p) => sel.has(p.id)), [data.photos, sel]);
  const pickedBytes = picked.reduce((s, p) => s + p.size, 0);
  const allShownPicked = shown.length > 0 && shown.every((p) => sel.has(p.id));
  const pickedAllFav = picked.length > 0 && picked.every((p) => favs.has(p.id));
  const selectShown = (on: boolean) =>
    setSel((s) => {
      const n = new Set(s);
      shown.forEach((p) => (on ? n.add(p.id) : n.delete(p.id)));
      return n;
    });
  const canDownloadSel = canDownload && (picked.length === 1 || (picked.length > 1 && data.allowZip));
  const downloadSel = () => {
    if (picked.length === 1) downloadOne(picked[0]);
    else if (picked.length > 1) setZip('sel');
  };
  useEffect(() => {
    if (!selecting || lb !== null || zip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitSel();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectShown(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecting, lb, zip, shown]);

  /* a long press on a photo starts selecting (phones) */
  const pressStart = (e: React.PointerEvent, n: number) => {
    const pr = press.current;
    clearTimeout(pr.timer);
    pr.fired = false;
    pr.touch = e.pointerType !== 'mouse';
    if (!pr.touch) return;
    pr.x = e.clientX;
    pr.y = e.clientY;
    pr.timer = setTimeout(() => {
      pr.fired = true;
      navigator.vibrate?.(12);
      pickTile(n, false);
    }, LONG_PRESS_MS);
  };
  const pressMove = (e: React.PointerEvent) => {
    const pr = press.current;
    if (pr.timer && Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 10) clearTimeout(pr.timer);
  };
  const pressEnd = () => clearTimeout(press.current.timer);

  useEffect(() => {
    if (!zip) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZip(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zip]);

  const zipSet = zip === 'favs' ? data.photos.filter((p) => favs.has(p.id)) : zip === 'sel' ? picked : data.photos;
  const parts = splitParts(zipSet.map((p) => ({ ...p, sizeBytes: p.size })));
  const longDate = (iso: string, utc = false) =>
    format.dateTime(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', ...(utc ? { timeZone: 'UTC' } : {}) });
  const event = data.eventLabel;
  // the event on one line, how long the gallery stays open on the next
  const meta = data.eventDate
    ? data.place
      ? t('metaPlace', { event, place: data.place, date: longDate(data.eventDate, true) })
      : t('metaNoPlace', { event, date: longDate(data.eventDate, true) })
    : data.place
      ? `${event}, ${data.place}.`
      : '';

  const sortName = (s: ClientSort) => t(s === 'album' ? 'sortAlbum' : s === 'taken' ? 'sortTaken' : 'sortName');
  const countLine =
    filter === 'all'
      ? t('showing', { count: shown.length })
      : t('inChapter', { count: shown.length, chapter: filter === 'favs' ? t('favs') : chapterName(filter) });

  const chips = [
    { id: 'all', label: t('all') },
    ...(data.chapters.length > 1 ? data.chapters.map((c) => ({ id: c.id, label: c.name })) : []),
    { id: 'favs', label: `${t('favs')} (${favs.size})` },
  ];
  // "Ceremonia, foto 12 de 80": a moment and a place in the story, never the camera's file name
  const photoLabel = (p: GPhoto, n: number) => {
    const ch = chapterName(p.chapterId);
    const pos = { n: n + 1, total: shown.length };
    return ch ? t('photoAltIn', { chapter: ch, ...pos }) : t('photoAlt', pos);
  };

  return (
    <>
      <main ref={mainRef} className={`${settle ? '' : 'view-in'}${selecting ? ' selecting' : ''}`}>
        <header className={`ghead gut wears-${data.header}`}>
          <HeaderScene kind={data.header} delay={0.6} />
          <div>
            <h1 ref={nameRef} data-name>
              {data.name}
            </h1>
            {meta && (
              <div className="meta what" data-words>
                {meta}
              </div>
            )}
            <div className="meta" data-words>
              {t('openUntil', { date: longDate(data.expiresAt) })}
            </div>
            <div className="meta" data-words>
              {canDownload ? t('note') : t('guestNote')}
            </div>
          </div>
          {data.photos.length > 0 && (
            <div className="acts">
              <button className="pill" disabled={!shown.length} onClick={openShow}>
                <IconShow />
                {t('showOpen')}
              </button>
              {canDownload && data.allowZip && (
                // one entry point: the sheet it opens chooses between all photos and favourites
                <button className="pill solid" aria-haspopup="dialog" onClick={() => setZip('all')}>
                  <IconDown />
                  {t('downloadAlbum')}
                </button>
              )}
            </div>
          )}
        </header>
        <div className={`bar gut${barHidden ? ' hid' : ''}`}>
          <div className="chips" role="group">
            {chips.map((c) => (
              <button key={c.id} className="chip" aria-pressed={filter === c.id} onClick={() => show(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="roll">
          <div className="rollhead gut">
            <div className="rollname" aria-live="polite">
              <h2 key={filter}>{filter === 'all' ? t('all') : filter === 'favs' ? t('favs') : chapterName(filter)}</h2>
              {shown.length > 0 && <p key={shown.length}>{t('showing', { count: shown.length })}</p>}
            </div>
            <div className="tools">
              <label className="sizer">
                <IconSmall />
                <input
                  type="range"
                  min={0}
                  max={SIZES.length - 1}
                  step={1}
                  value={size}
                  aria-label={t('sizeLabel')}
                  aria-valuetext={t('of', { n: size + 1, total: SIZES.length })}
                  onChange={(e) => changeSize(Number(e.target.value))}
                />
                <IconLarge />
              </label>
              <label className="sortby">
                <span className="sr">{t('sortLabel')}</span>
                <select value={sortBy} onChange={(e) => changeSort(e.target.value as ClientSort)} aria-label={t('sortLabel')}>
                  {sorts.map((s) => (
                    <option key={s} value={s}>
                      {sortName(s)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sortmenu">
                <button className="chip sortbtn" aria-expanded={menu} aria-haspopup="true" aria-label={t('sortLabel')} onClick={() => setMenu((m) => !m)}>
                  <IconSort />
                </button>
                {menu && (
                  <div className="menu" role="menu" aria-label={t('sortLabel')}>
                    <p className="small">{countLine}</p>
                    <b>{t('sortLabel')}</b>
                    {sorts.map((s) => (
                      <button
                        key={s}
                        role="menuitemradio"
                        aria-checked={sortBy === s}
                        onClick={() => {
                          changeSort(s);
                          setMenu(false);
                        }}
                      >
                        <IconCheck />
                        {sortName(s)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="grid gut" ref={gridRef}>
            {shown.map((p, n) => {
              const faved = favs.has(p.id);
              const on = sel.has(p.id);
              const box = boxes[n];
              return (
                <figure
                  key={p.id}
                  // selection lives in a data attribute: the "in" class is added outside React
                  className={`tile${first.has(p.id) ? ' in' : ''}`}
                  data-n={n}
                  data-id={p.id}
                  data-sel={on || undefined}
                  style={box ? ({ width: box.w, height: box.h, '--b': `${buttonSize(targetH, phone, box.w)}px` } as React.CSSProperties) : ({ '--ar': (p.w / p.h || 1.5).toFixed(3) } as React.CSSProperties)}
                  tabIndex={0}
                  role="button"
                  aria-label={photoLabel(p, n)}
                  aria-pressed={selecting ? on : undefined}
                  onPointerDown={(e) => pressStart(e, n)}
                  onPointerMove={pressMove}
                  onPointerUp={pressEnd}
                  onPointerCancel={pressEnd}
                  onPointerLeave={pressEnd}
                  onContextMenu={(e) => press.current.touch && e.preventDefault()}
                  onClick={(e) => {
                    if (press.current.fired) {
                      press.current.fired = false;
                      return;
                    }
                    if (selecting) pickTile(n, e.shiftKey);
                    else openAt(n);
                  }}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || (selecting && e.key === ' ')) {
                      e.preventDefault();
                      if (selecting) pickTile(n, e.shiftKey);
                      else openAt(n);
                    }
                  }}
                >
                  <img src={box && Math.max(box.w, box.h) > SM_MAX ? p.lg : p.sm} style={{ objectPosition: focusPosition(p) }} width={p.w} height={p.h} alt={photoLabel(p, n)} loading={n < 12 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
                  <button
                    className="pick"
                    aria-label={t('selectPhoto', { name: photoLabel(p, n) })}
                    aria-pressed={on}
                    tabIndex={selecting ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      pickTile(n, e.shiftKey);
                    }}
                  >
                    <IconCheck />
                  </button>
                  {faved && (
                    <svg className="heart" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
                    </svg>
                  )}
                  <div className="ov">
                    <span className="btns">
                      <button
                        className={`ib${faved ? ' fav' : ''}`}
                        aria-label={t('favourite')}
                        aria-pressed={faved}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFav(p.id);
                        }}
                      >
                        <IconHeart />
                      </button>
                      {canDownload && (
                        <button
                          className="ib dl"
                          aria-label={t('downloadOriginal')}
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadOne(p);
                          }}
                        >
                          <IconDown />
                        </button>
                      )}
                    </span>
                  </div>
                </figure>
              );
            })}
          </div>
          {!shown.length && (
            <p className="empty gut">
              <Flash />
              {filter === 'favs' ? t('empty') : t('preparing')}
            </p>
          )}
        </div>
      </main>

      <nav className={`rail gbar${typing ? ' away' : ''}`} aria-label={t('barLabel')}>
        <div className="grp">
          <button className="ri" aria-label={favs.size ? `${t('favs')} (${favs.size})` : t('favs')} aria-pressed={filter === 'favs'} onClick={() => show(filter === 'favs' ? 'all' : 'favs')}>
            <span className="ic">
              <IconHeart />
              {favs.size > 0 && <i className="badge" key={favs.size}>{favs.size}</i>}
            </span>
            <RailLabel label={t('favs')} hint={t('favsHint')} />
          </button>
          <button className="ri" aria-label={t('select')} aria-pressed={selecting} onClick={() => (selecting ? exitSel() : setSelecting(true))}>
            <span className="ic">
              <IconSelect />
            </span>
            <RailLabel label={selecting ? t('selectDone') : t('select')} hint={selecting ? t('selectExit') : t('selectRailHint')} />
          </button>
          {canDownload && data.allowZip && (
            <button className="ri" aria-label={t('downloadAlbum')} aria-haspopup="dialog" onClick={() => setZip('all')}>
              <span className="ic">
                <IconDown />
              </span>
              <RailLabel label={t('downloadAlbum')} hint={t('downloadHint')} />
            </button>
          )}
          {/* phones have it under the name: the dock has no room for a fourth */}
          <button className="ri shri" aria-label={t('showOpen')} disabled={!shown.length} onClick={openShow}>
            <span className="ic">
              <IconShow />
            </span>
            <RailLabel label={t('show')} hint={t('showHint')} />
          </button>
        </div>
        <div className="grp">
          <form action={leaveGallery}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="gallery" value={data.id} />
            <button className="ri key" type="submit" aria-label={t('leave')}>
              <span className="ic">
                <IconLeave />
              </span>
              <RailLabel label={t('leaveShort')} hint={t('leaveHint')} />
            </button>
          </form>
        </div>
      </nav>

      {selecting && (
        <div className="selbar" role="region" aria-label={t('selection')}>
          <button className="ib" aria-label={t('selectExit')} onClick={exitSel}>
            <IconClose />
          </button>
          <div className="selinfo" aria-live="polite">
            <strong key={picked.length}>{t('selectedCount', { count: picked.length })}</strong>
            <small>{picked.length ? human(pickedBytes) : t('selectHint')}</small>
          </div>
          <div className="selacts">
            <button className="pill quiet" onClick={() => selectShown(!allShownPicked)} disabled={!shown.length}>
              {allShownPicked ? t('selectNone') : t('selectAll')}
            </button>
            <button
              className="pill tog heart"
              disabled={!picked.length}
              aria-pressed={pickedAllFav}
              aria-label={pickedAllFav ? t('removeFav') : t('addFav')}
              onClick={() => favMany(picked.map((p) => p.id), !pickedAllFav)}
            >
              <IconHeart />
              <span>{pickedAllFav ? t('removeFav') : t('addFav')}</span>
            </button>
            {canDownload && (data.allowZip || picked.length <= 1) && (
              <button className="pill solid" disabled={!canDownloadSel} onClick={downloadSel}>
                <IconDown />
                <span>{t('downloadSel', { count: picked.length })}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {lb !== null && shown[lb] && (
        <Viewer
          photos={shown}
          index={lb}
          onIndex={setLb}
          onClose={closeViewer}
          tileOf={tileOf}
          favs={favs}
          onFav={toggleFav}
          canDownload={canDownload}
          onDownload={downloadOne}
          caption={(p) => ({ title: chapterName(p.chapterId) })}
        />
      )}

      {playing && (
        <Show
          photos={playing}
          chapters={filter === 'all' ? data.chapters : NONE}
          name={data.name}
          header={data.header}
          meta={meta}
          title={filter === 'all' ? undefined : filter === 'favs' ? t('favs') : chapterName(filter)}
          label={(p) => photoLabel(p, playing.indexOf(p))}
          onClose={closeShow}
        />
      )}

      {zip && (
        <div className="scrim" role="dialog" aria-modal="true" aria-label={zip === 'sel' ? t('zipSelTitle') : t('zipTitle')} onClick={(e) => e.target === e.currentTarget && setZip(null)}>
          <div className="sheet">
            <h3>{zip === 'sel' ? t('zipSelTitle') : t('zipTitle')}</h3>
            {zip !== 'sel' && favs.size > 0 && (
              <div className="chips zipset" role="group" aria-label={t('zipWhich')}>
                <button className="chip" aria-pressed={zip === 'all'} onClick={() => setZip('all')}>
                  {t('zipAll', { count: data.photos.length })}
                </button>
                <button className="chip" aria-pressed={zip === 'favs'} onClick={() => setZip('favs')}>
                  {t('zipFavs', { count: favs.size })}
                </button>
              </div>
            )}
            <div className="small">{t('zipSub', { count: zipSet.length, size: human(zipSet.reduce((s, p) => s + p.size, 0)) })}</div>
            <ul className="parts">
              {parts.map((part, i) => (
                <li key={i}>
                  <span>
                    {t('zipPart', { n: i + 1, total: parts.length })}
                    <small>{t('zipPartSize', { count: part.length, size: human(part.reduce((s, p) => s + p.size, 0)) })}</small>
                  </span>
                  {zip === 'sel' ? (
                    // a picked set can be long, so it goes as a form post; the answer is a download
                    <form method="post" action={`/api/gallery/zip?g=${data.id}`} onSubmit={() => say(t('started'))}>
                      <input type="hidden" name="ids" value={part.map((p) => p.id).join(',')} />
                      <input type="hidden" name="part" value={i + 1} />
                      <input type="hidden" name="parts" value={parts.length} />
                      <button className="pill solid" type="submit">
                        {t('download')}
                      </button>
                    </form>
                  ) : (
                    <a className="pill solid" href={`/api/gallery/zip?g=${data.id}&set=${zip}&part=${i + 1}`} download onClick={() => say(t('started'))}>
                      {t('download')}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <div className="acts">
              <button className="pill" onClick={() => setZip(null)} autoFocus>
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={`toast${toast ? ' on' : ''}${selecting ? ' up' : ''}`} role="status">
        {toast}
      </div>
      {settle === 'flash' && (
        <div ref={flashRef} className="flash settle" aria-hidden="true">
          <div className="wash" />
        </div>
      )}
    </>
  );
}
