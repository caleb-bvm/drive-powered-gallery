'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { leaveGallery } from '@/app/[locale]/gallery/actions';
import { HeaderScene } from '@/components/site/stage/HeaderScene';
import type { GalleryData, GPhoto } from '@/lib/gallery-types';
import { justify } from '@/lib/justify';
import { sortForClient, type ClientSort } from '@/lib/photo-order';
import {
  SymAdd,
  SymCalendarMonth,
  SymCelebration,
  SymCheck,
  SymCheckCircle,
  SymChevronLeft,
  SymChevronRight,
  SymClose,
  SymDeselect,
  SymDownload,
  SymFavorite,
  SymFolderZip,
  SymImage,
  SymKeyboardArrowDown,
  SymLocationOn,
  SymLogout,
  SymPhotoLibrary,
  SymSchedule,
  SymSelectAll,
  SymSlideshow,
  SymSort,
  SymTune,
} from '../icons';
import { Lens, type LensPhoto } from '../Lens';
import { Menu } from '../Menu';
import { Sheet } from '../Sheet';
import { useSnack } from '../Snack';
import { calm } from '../spring';
import { Tip } from '../Tip';
import { spring, useFlow, welcome, type Spot } from './motion';
import { Show } from './Show';
import { Tile } from './Tile';
import { bytes, human, ZipSheet, type ZipSet } from './ZipSheet';

/** Left by the code page: 'flash' asks for an entrance, 'calm' for none. */
const FLASH_FLAG = 'mg-flash';
/** Marks the history entry pushed while the viewer is open, so Back closes it. */
const VIEWER_STATE = 'mgViewer';
/** The same for the show. */
const SHOW_STATE = 'mgShow';
const LONG_PRESS_MS = 450;
/** The client's sort choice, kept on their device only. */
const SORT_KEY = 'mg-sort';
const SORTS: ClientSort[] = ['album', 'taken', 'name'];
/** Row height: on a desktop it grows with the page, on a phone there are two or so per row. */
const rowHeight = (w: number) => Math.min(420, Math.max(260, w * 0.15));
const ROW_H_PHONE = 170;
/** What the size multiplies that height by; the middle stop leaves it as it is. */
const SIZES = [0.55, 0.75, 1, 1.4, 2.1];
/** The corners grow with the photos. */
const CORNERS = ['var(--r-s)', 'var(--r-m)', 'var(--r-l)', 'var(--r-li)', 'var(--r-xl)'];
const SIZE_KEY = 'mg-size';
const SIZE_DEFAULT = 2;
/** Past this length the small preview (640px) would look soft, so the tile takes the large one. */
const SM_MAX = 760;
const PHONE = 600;
/** The buttons over the photos grow with the chosen size, alike in every photo; only a very narrow one gets smaller ones, so two always fit. */
const buttonSize = (target: number, phone: boolean, w: number) => Math.round(Math.min(w * 0.36, phone ? 40 : 48, Math.max(28, target * (phone ? 0.2 : 0.15))));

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

const keep = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};

/** Another set with these in it or out of it. */
const withIds = (s: Set<string>, ids: string[], on: boolean) => {
  const n = new Set(s);
  ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
  return n;
};

/** A client's gallery: their photos, their favourites, the originals and the show. */
export function Gallery({ data }: { data: GalleryData }) {
  const t = useTranslations('gallery');
  const tm = useTranslations('m3.gallery');
  const locale = useLocale();
  const format = useFormatter();
  const say = useSnack();
  const canDownload = data.role === 'client';
  const canZip = canDownload && data.allowZip;

  /* ---- what is shown, in which order and how large ---- */
  const [filter, setFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<ClientSort>('album');
  const [size, setSize] = useState(SIZE_DEFAULT);
  const [favs, setFavs] = useState<Set<string>>(() => new Set(data.favourites));
  const hasDates = useMemo(() => data.photos.some((p) => p.takenAt), [data.photos]);
  const sorts = SORTS.filter((s) => s !== 'taken' || hasDates);
  // before it is drawn, so that it opens as they left it
  useLayoutEffect(() => {
    try {
      const s = localStorage.getItem(SORT_KEY) as ClientSort | null;
      if (s && sorts.includes(s)) setSortBy(s);
      const n = Number(localStorage.getItem(SIZE_KEY) ?? NaN);
      if (n in SIZES) setSize(n);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const chapterName = useCallback((id: string | null) => data.chapters.find((c) => c.id === id)?.name ?? '', [data.chapters]);
  const sorted = useMemo(() => sortForClient(data.photos, sortBy), [data.photos, sortBy]);
  // the hearts only change what is on the page while it shows the favourites
  const only = filter === 'favs' ? favs : null;
  const shown = useMemo(() => sorted.filter((p) => (filter === 'all' ? true : only ? only.has(p.id) : p.chapterId === filter)), [sorted, filter, only]);

  /* ---- the rows ---- */
  const gridRef = useRef<HTMLUListElement>(null);
  const [room, setRoom] = useState({ w: 0, gap: 0, phone: false });
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      // the exact width, rounded down: a hair too wide and the page would scroll sideways
      const w = Math.floor(grid.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
      const phone = window.innerWidth <= PHONE;
      setRoom((r) => (r.w === w && r.gap === gap && r.phone === phone ? r : { w, gap, phone }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    return () => ro.disconnect();
  }, []);
  const baseH = room.phone ? ROW_H_PHONE : rowHeight(room.w);
  const targetH = baseH * SIZES[size];
  const spots = useMemo<Spot[]>(() => {
    if (!room.w) return [];
    let x = 0;
    let y = 0;
    return justify(shown, room.w, targetH, room.gap, Math.max(baseH, targetH) * 2.4).map(({ w, h }, i) => {
      const s = { id: shown[i].id, x, y, w, h };
      x += w + room.gap;
      if (x >= room.w - 1) {
        x = 0;
        y += h + room.gap;
      }
      return s;
    });
  }, [shown, room, baseH, targetH]);
  const last = spots[spots.length - 1];

  const hold = useFlow(gridRef, spots);
  const show = (f: string) => {
    if (f === filter) return;
    hold('start');
    setFilter(f);
  };
  const changeSort = (s: ClientSort) => {
    if (s === sortBy) return;
    hold('start');
    setSortBy(s);
    keep(SORT_KEY, s === 'album' ? null : s);
  };
  const changeSize = (n: number) => {
    if (n === size) return;
    hold('keep');
    setSize(n);
    keep(SIZE_KEY, n === SIZE_DEFAULT ? null : String(n));
  };

  /* ---- arriving from the code page ---- */
  useLayoutEffect(() => {
    let flag: string | null = null;
    try {
      flag = sessionStorage.getItem(FLASH_FLAG);
      sessionStorage.removeItem(FLASH_FLAG);
    } catch {}
    if (flag === 'flash') welcome(gridRef.current);
  }, []);

  /* ---- the page while it is scrolled ---- */
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [deep, setDeep] = useState(false);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!top.current || !end.current) return;
    const a = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 200), { rootMargin: '-67px 0px 0px' });
    // the chapters take the place of the name of the site only once there are photos behind both
    const b = new IntersectionObserver(([e]) => setDeep(!e.isIntersecting && e.boundingClientRect.top < 200), { rootMargin: '-1px 0px 0px' });
    // once what follows the photos fills half the screen, the floating buttons step aside
    const c = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { rootMargin: '-55% 0px 99999px' });
    a.observe(top.current);
    b.observe(top.current);
    c.observe(end.current);
    return () => [a, b, c].forEach((o) => o.disconnect());
  }, []);
  // the buttons at the thumb leave while the page goes down and are back as soon as it stops
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const on = () => {
      dock.current?.setAttribute('data-moving', '');
      clearTimeout(id);
      id = setTimeout(() => dock.current?.removeAttribute('data-moving'), 450);
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      clearTimeout(id);
      window.removeEventListener('scroll', on);
    };
  }, []);

  /* ---- favourites: at once on the screen, and back if the server says no ---- */
  /** The last thing asked for each photo. */
  const asked = useRef(new Map<string, Promise<unknown>>());
  const mark = async (ids: string[], on: boolean, body: object) => {
    if (filter === 'favs') hold('stay');
    const changed = ids.filter((id) => favs.has(id) !== on);
    setFavs((s) => withIds(s, ids, on));
    // a photo changed again before the server answered waits its turn, so the last thing asked is what stays saved
    const waits = ids.flatMap((id) => asked.current.get(id) ?? []);
    const sent = waits.length ? Promise.all(waits).then(() => send(body, on)) : send(body, on);
    ids.forEach((id) => asked.current.set(id, sent));
    const saved = await sent;
    const mine = ids.filter((id) => asked.current.get(id) === sent);
    mine.forEach((id) => asked.current.delete(id));
    if (saved) return;
    // what they have changed again since then is not touched
    const back = changed.filter((id) => mine.includes(id));
    setFavs((s) => withIds(s, back, !on));
    say(t('saveFailed'));
  };
  const send = async (body: object, on: boolean) => {
    const text = JSON.stringify({ ...body, on });
    const r = await fetch(`/api/gallery/favourites?g=${data.id}`, {
      method: 'POST',
      // it arrives even if they leave right after; browsers refuse that for more than 64 KB
      keepalive: text.length < 60_000,
      headers: { 'content-type': 'application/json' },
      body: text,
    }).catch(() => null);
    return !!r?.ok;
  };
  const toggleFav = (id: string) => {
    const on = !favs.has(id);
    say(on ? t('added') : t('removed'));
    mark([id], on, { photoId: id });
  };
  /** Heart or un-heart many photos in one go (the selection). */
  const favMany = (ids: string[], on: boolean) => {
    if (!ids.length) return;
    say(t(on ? 'favSelDone' : 'unfavSelDone', { count: ids.length }));
    mark(ids, on, { photoIds: ids });
  };

  const downloadOne = (p: GPhoto) => {
    startDownload(`/api/gallery/photos/${p.id}/original?g=${data.id}`);
    say(t('singleStarted'));
  };

  /* ---- the viewer: opening it adds a history entry, so the phone's Back button closes it ---- */
  const [lb, setLb] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const isOpen = useRef(false);
  const openAt = (n: number) => {
    try {
      if (!window.history.state?.[VIEWER_STATE]) {
        // closing goes back in history: the page must stay at the photo, not where the browser remembers it
        window.history.scrollRestoration = 'manual';
        window.history.pushState({ ...window.history.state, [VIEWER_STATE]: true }, '');
      }
    } catch {}
    isOpen.current = true;
    setLeaving(false);
    setLb(n);
  };
  /** The photo is back in its place. */
  const closed = useCallback(() => {
    if (!isOpen.current) return;
    isOpen.current = false;
    setLb(null);
    setLeaving(false);
    if (window.history.state?.[VIEWER_STATE]) window.history.back();
    // once the step back is over, reloads remember the place again
    setTimeout(() => {
      if (!isOpen.current && !window.history.state?.[SHOW_STATE]) window.history.scrollRestoration = 'auto';
    }, 300);
  }, []);
  useEffect(() => {
    const onPop = () => {
      if (isOpen.current && !window.history.state?.[VIEWER_STATE]) setLeaving(true);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // a heart taken away in the viewer, while it shows the favourites
  useEffect(() => {
    if (lb === null || shown[lb]) return;
    if (shown.length) setLb(shown.length - 1);
    else closed();
  }, [lb, shown, closed]);
  // what moves behind the name rests while something covers it
  const [playing, setPlaying] = useState<GPhoto[] | null>(null);
  useEffect(() => {
    document.documentElement.classList.toggle('held', lb !== null || !!playing);
    return () => document.documentElement.classList.remove('held');
  }, [lb, playing]);
  const tileOf = useCallback((n: number) => gridRef.current?.querySelector<HTMLElement>(`.g-tile[data-n="${n}"]`) ?? null, []);

  /* ---- the show plays what is on the page: the whole gallery, a chapter or the favourites ---- */
  const place = useRef(0);
  const going = useRef(false);
  const openShow = () => {
    exitSel();
    going.current = false;
    place.current = window.scrollY;
    // it must be asked for right in the click; iPhones don't have it, and there it fills the window
    document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      window.history.scrollRestoration = 'manual';
      window.history.pushState({ ...window.history.state, [SHOW_STATE]: true }, '');
    } catch {}
    setPlaying(shown);
  };
  /** Asked twice (two touches, or Escape, which also leaves the full screen), it must go back only once, or it would leave the gallery. */
  const closeShow = useCallback(() => {
    if (going.current) return;
    going.current = true;
    if (window.history.state?.[SHOW_STATE]) window.history.back();
    else {
      setPlaying(null);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }, []);
  useEffect(() => {
    if (!playing) return;
    const onPop = () => {
      if (window.history.state?.[SHOW_STATE]) return;
      going.current = true;
      const stage = calm() ? null : document.querySelector('.g-show');
      const gone = () => setPlaying(null);
      if (stage) stage.animate([{ opacity: 1 }, { opacity: 0 }], { ...spring('slow-effects'), fill: 'forwards' }).finished.then(gone, gone);
      else gone();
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

  /* ---- picking several ---- */
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const anchor = useRef<number | null>(null);
  const pickTile = (n: number, range: boolean) => {
    const id = shown[n].id;
    const on = !sel.has(id);
    const from = range && anchor.current !== null && shown[anchor.current] ? anchor.current : n;
    setSelecting(true);
    setSel((s) =>
      withIds(
        s,
        shown.slice(Math.min(from, n), Math.max(from, n) + 1).map((p) => p.id),
        on,
      ),
    );
    anchor.current = n;
  };
  const exitSel = () => {
    setSelecting(false);
    setSel(new Set());
    anchor.current = null;
  };
  const picked = useMemo(() => data.photos.filter((p) => sel.has(p.id)), [data.photos, sel]);
  const allShownPicked = shown.length > 0 && shown.every((p) => sel.has(p.id));
  const pickedAllFav = picked.length > 0 && picked.every((p) => favs.has(p.id));
  const selectShown = (on: boolean) =>
    setSel((s) =>
      withIds(
        s,
        shown.map((p) => p.id),
        on,
      ),
    );
  const downloadSel = () => {
    if (picked.length === 1) downloadOne(picked[0]);
    else if (picked.length > 1) setZip('sel');
  };

  const [zip, setZip] = useState<ZipSet | null>(null);
  const [options, setOptions] = useState(false);
  const openOptions = () => {
    // what changes has to be seen over the sheet
    const y = top.current?.getBoundingClientRect().top ?? 0;
    if (y > 0) window.scrollBy({ top: y + 2, behavior: calm() ? 'instant' : 'smooth' });
    setOptions(true);
  };
  useEffect(() => {
    if (!selecting || lb !== null || zip || options) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') exitSel();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectShown(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecting, lb, zip, options, shown]);

  /* ---- the grid hears for all of its photos ---- */
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; fired: boolean; touch: boolean }>({ x: 0, y: 0, fired: false, touch: false });
  const numberOf = (e: React.SyntheticEvent) => {
    const n = (e.target as Element).closest<HTMLElement>('.g-tile')?.dataset.n;
    return n === undefined ? -1 : Number(n);
  };
  const onClick = (e: React.MouseEvent) => {
    if (press.current.fired) {
      press.current.fired = false;
      return;
    }
    const n = numberOf(e);
    const p = shown[n];
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    // while picking, the whole tile counts, its frame too
    if (!p || (!act && !selecting)) return;
    if (selecting || act === 'pick') pickTile(n, e.shiftKey);
    else if (act === 'fav') toggleFav(p.id);
    else if (act === 'dl') downloadOne(p);
    else openAt(n);
  };
  /* a long press on a photo starts selecting (phones) */
  const pressStart = (e: React.PointerEvent) => {
    const pr = press.current;
    clearTimeout(pr.timer);
    pr.fired = false;
    pr.touch = e.pointerType !== 'mouse';
    const n = numberOf(e);
    if (!pr.touch || n < 0) return;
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
  useEffect(() => () => clearTimeout(press.current.timer), []);

  /* ---- words ---- */
  const longDate = (iso: string, utc = false) => format.dateTime(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', ...(utc ? { timeZone: 'UTC' } : {}) });
  const event = data.eventLabel;
  const meta = data.eventDate
    ? data.place
      ? t('metaPlace', { event, place: data.place, date: longDate(data.eventDate, true) })
      : t('metaNoPlace', { event, date: longDate(data.eventDate, true) })
    : data.place
      ? `${event}, ${data.place}.`
      : '';
  const sortName = (s: ClientSort) => t(s === 'album' ? 'sortAlbum' : s === 'taken' ? 'sortTaken' : 'sortName');
  const filterName = filter === 'all' ? t('all') : filter === 'favs' ? t('favs') : chapterName(filter);
  const photoLabel = useCallback(
    (p: GPhoto, n: number, total: number) => {
      const chapter = chapterName(p.chapterId);
      const pos = { n: n + 1, total };
      return chapter ? t('photoAltIn', { chapter, ...pos }) : t('photoAlt', pos);
    },
    [chapterName, t],
  );
  const labels = useMemo(
    () =>
      shown.map((p, n) => {
        const name = photoLabel(p, n, shown.length);
        return { name, pick: t('selectPhoto', { name }) };
      }),
    [shown, photoLabel, t],
  );
  const lens = useMemo<LensPhoto[]>(() => shown.map((p, n) => ({ id: p.id, w: p.w, h: p.h, sm: p.sm, lg: p.lg, alt: labels[n].name })), [shown, labels]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    data.photos.forEach((p) => p.chapterId && m.set(p.chapterId, (m.get(p.chapterId) ?? 0) + 1));
    return m;
  }, [data.photos]);

  const facts = [
    meta && { icon: SymCelebration, text: event },
    data.eventDate && { icon: SymCalendarMonth, text: longDate(data.eventDate, true) },
    data.place && { icon: SymLocationOn, text: data.place },
    data.photos.length > 0 && { icon: SymPhotoLibrary, text: t('showing', { count: data.photos.length }) },
    { icon: SymSchedule, text: t('openUntil', { date: longDate(data.expiresAt) }).replace(/\.$/, '') },
  ].filter((f) => !!f);
  const favWord = pickedAllFav ? t('removeFav') : t('addFav');
  const sizeProps = {
    type: 'range',
    min: 0,
    max: SIZES.length - 1,
    step: 1,
    value: size,
    'aria-label': t('sizeLabel'),
    'aria-valuetext': t('of', { n: size + 1, total: SIZES.length }),
    className: 'm-slider',
    style: { '--at': `${(size / (SIZES.length - 1)) * 100}%` } as React.CSSProperties,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => changeSize(Number(e.target.value)),
  } as const;

  return (
    <>
      <header className={`g-head wears-${data.header}`}>
        <HeaderScene kind={data.header} delay={0.5} />
        <h1 className="t-hero" data-name style={{ '--len': Math.max(...data.name.split(/\s+/).map((w) => w.length), 6) } as React.CSSProperties}>
          {data.name}
        </h1>
        <div>
          <ul className="facts" aria-label={tm('facts')} data-words>
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className={Icon === SymPhotoLibrary ? 't-label-l em count' : 't-label-l em'}>
                <Icon />
                {text}
              </li>
            ))}
          </ul>
          <p className="t-body-m note" data-words>
            {canDownload ? t('note') : t('guestNote')}
          </p>
        </div>
        <div className="m-group acts">
          {data.photos.length > 0 && canZip && (
            // one entry point: the sheet it opens chooses between all photos and favourites
            <button type="button" className="m-btn m m-state zip" aria-haspopup="dialog" onClick={() => setZip('all')}>
              <SymDownload />
              {t('downloadAlbum')}
            </button>
          )}
          {data.photos.length > 0 && (
            <button type="button" className="m-btn tonal m m-state" disabled={!shown.length} onClick={openShow}>
              <SymSlideshow />
              {t('showOpen')}
            </button>
          )}
          <form action={leaveGallery}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="gallery" value={data.id} />
            <button className="m-icon m outlined m-state" type="submit" aria-label={t('leave')} data-tip="">
              <SymLogout />
              <Tip>{t('leave')}</Tip>
            </button>
          </form>
        </div>
      </header>

      {/* the bar stays for as long as there are photos, not over what comes after them */}
      <div className="g-body">
        <div ref={top} className="g-sentry" />
        <div className="g-bar" data-stuck={stuck || undefined} data-deep={deep || undefined}>
          <Chapters at={filter}>
            <button type="button" className="m-chip m-state" aria-pressed={filter === 'all'} onClick={() => show('all')}>
              {t('all')}
              <small>{data.photos.length}</small>
            </button>
            <button type="button" className="m-chip m-state" aria-pressed={filter === 'favs'} onClick={() => show('favs')}>
              <SymFavorite fill={filter === 'favs'} />
              {t('favs')}
              <small key={favs.size} className="tally">
                {favs.size}
              </small>
            </button>
            {data.chapters.length > 1 &&
              data.chapters.map((c) => (
                <button key={c.id} type="button" className="m-chip m-state" aria-pressed={filter === c.id} onClick={() => show(c.id)}>
                  {c.name}
                  <small>{counts.get(c.id)}</small>
                </button>
              ))}
          </Chapters>
          {/* on wide screens everything is here; on a phone, down at the thumb */}
          <div className="tools" role="toolbar" aria-label={t('barLabel')}>
            <label className="sizer">
              <SymImage />
              <input {...sizeProps} />
              <SymImage />
            </label>
            <Menu
              label={`${t('sortLabel')}: ${sortName(sortBy)}`}
              className="m-btn tonal m-state"
              button={
                <>
                  <SymSort />
                  <span>{sortName(sortBy)}</span>
                  <SymKeyboardArrowDown />
                </>
              }
            >
              {sorts.map((s) => (
                <button key={s} type="button" role="menuitemradio" aria-checked={sortBy === s} className="m-state" onClick={() => changeSort(s)}>
                  <SymCheck className={sortBy === s ? undefined : 'off'} />
                  {sortName(s)}
                </button>
              ))}
            </Menu>
            <button type="button" className="m-btn outlined m-state pick" aria-label={selecting ? t('selectDone') : t('select')} aria-pressed={selecting} disabled={!shown.length && !selecting} data-tip="" onClick={() => (selecting ? exitSel() : setSelecting(true))}>
              <SymCheckCircle fill={selecting} />
              <span>{selecting ? t('selectDone') : t('select')}</span>
              <Tip at="below">{selecting ? t('selectDone') : t('select')}</Tip>
            </button>
            {stuck && (
              <>
                <button type="button" className="m-icon tonal m-state late" aria-label={t('showOpen')} disabled={!shown.length} data-tip="" onClick={openShow}>
                  <SymSlideshow />
                  <Tip at="below">{t('showOpen')}</Tip>
                </button>
                {canZip && (
                  <button type="button" className="m-icon filled m-state late" aria-label={t('downloadAlbum')} aria-haspopup="dialog" data-tip="" onClick={() => setZip('all')}>
                    <SymDownload />
                    <Tip at="below">{t('downloadAlbum')}</Tip>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <section className="g-roll" aria-labelledby="g-now">
          {/* the chosen chip says it to the eye */}
          <div className="vh" aria-live="polite">
            <h2 id="g-now">{filterName}</h2>
            {shown.length > 0 && <p>{t('showing', { count: shown.length })}</p>}
          </div>
          <ul
            ref={gridRef}
            className="g-grid"
            data-laid={last ? '' : undefined}
            data-selecting={selecting || undefined}
            style={{ '--corner': CORNERS[size], height: last ? last.y + last.h : undefined } as React.CSSProperties}
            onClick={onClick}
            onPointerDown={pressStart}
            onPointerMove={pressMove}
            onPointerUp={pressEnd}
            onPointerCancel={pressEnd}
            onContextMenu={(e) => press.current.touch && e.preventDefault()}
          >
            {shown.map((p, n) => {
              const s = spots[n];
              return (
                <Tile
                  key={p.id}
                  photo={p}
                  n={n}
                  label={labels[n].name}
                  pickLabel={labels[n].pick}
                  favLabel={t('favourite')}
                  dlLabel={t('downloadOriginal')}
                  x={s?.x}
                  y={s?.y}
                  w={s?.w}
                  h={s?.h}
                  b={s && buttonSize(targetH, room.phone, s.w)}
                  large={!!s && Math.max(s.w, s.h) > SM_MAX}
                  faved={favs.has(p.id)}
                  on={sel.has(p.id)}
                  selecting={selecting}
                  canDownload={canDownload}
                />
              );
            })}
          </ul>
          {!shown.length && (
            <div className="g-empty">
              <span className="m-shape" aria-hidden="true">
                {filter === 'favs' ? <SymFavorite fill /> : <SymPhotoLibrary />}
              </span>
              <p className="t-title-l">{filter === 'favs' ? t('empty') : t('preparing')}</p>
              {filter !== 'all' && (
                <button type="button" className="m-btn tonal m m-state" onClick={() => show('all')}>
                  {t('all')}
                </button>
              )}
            </div>
          )}
        </section>
        <div ref={end} className="g-sentry" />
      </div>

      {selecting ? (
        <div className="g-dock pick">
          <div className="m-toolbar vivid" role="toolbar" aria-label={t('selection')}>
            <button type="button" className="m-icon m-state" aria-label={t('selectExit')} data-tip="" onClick={exitSel}>
              <SymClose />
              <Tip>{t('selectExit')}</Tip>
            </button>
            <div className="sum" aria-live="polite">
              <strong key={picked.length} className="t-title-m em">
                {t('selectedCount', { count: picked.length })}
              </strong>
              <small className="t-body-s">{picked.length ? human(bytes(picked)) : t('selectHint')}</small>
            </div>
            <button type="button" className="m-btn text m-state" aria-label={allShownPicked ? t('selectNone') : t('selectAll')} onClick={() => selectShown(!allShownPicked)} disabled={!shown.length}>
              {allShownPicked ? <SymDeselect /> : <SymSelectAll />}
              <span>{allShownPicked ? t('selectNone') : t('selectAll')}</span>
            </button>
            <button type="button" className="m-btn text m-state heart" disabled={!picked.length} aria-pressed={pickedAllFav} aria-label={favWord} onClick={() => favMany([...sel], !pickedAllFav)}>
              <SymFavorite fill={pickedAllFav} />
              <span>{favWord}</span>
            </button>
            {canDownload && (data.allowZip || picked.length <= 1) && (
              <button type="button" className="m-btn m-state go" aria-label={t('downloadSel', { count: picked.length })} disabled={!picked.length} onClick={downloadSel}>
                <SymDownload />
                <span>{t('downloadSel', { count: picked.length })}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        data.photos.length > 0 && (
          <div ref={dock} className="g-dock view" data-past={past || undefined}>
            <div className="m-toolbar" role="toolbar" aria-label={t('barLabel')}>
              <button type="button" className="m-icon m-state" aria-label={favs.size ? `${t('favs')} (${favs.size})` : t('favs')} aria-pressed={filter === 'favs'} onClick={() => show(filter === 'favs' ? 'all' : 'favs')}>
                <SymFavorite fill={filter === 'favs'} />
                {favs.size > 0 && (
                  <i className="badge" key={favs.size}>
                    {favs.size}
                  </i>
                )}
              </button>
              <button type="button" className="m-icon m-state" aria-label={t('select')} disabled={!shown.length} onClick={() => setSelecting(true)}>
                <SymCheckCircle />
              </button>
              <button type="button" className="m-icon m-state" aria-label={t('showOpen')} disabled={!shown.length} onClick={openShow}>
                <SymSlideshow />
              </button>
              <button type="button" className="m-icon m-state" aria-label={tm('options')} aria-haspopup="dialog" onClick={openOptions}>
                <SymTune />
              </button>
            </div>
            {canZip && <Downloads favs={favs.size} onZip={setZip} onSelect={() => setSelecting(true)} />}
          </div>
        )
      )}

      {lb !== null && shown[lb] && (
        <Lens
          photos={lens}
          index={lb}
          onIndex={setLb}
          onClose={closed}
          leaving={leaving}
          tileOf={tileOf}
          help={t('keys')}
          caption={(n) => ({ title: chapterName(shown[n]?.chapterId ?? null) })}
          onKey={(k) => {
            if (k.toLowerCase() !== 'f') return false;
            toggleFav(shown[lb].id);
            return true;
          }}
          actions={(n) => {
            const p = shown[n];
            if (!p) return null;
            const on = favs.has(p.id);
            return (
              <>
                <button type="button" className="m-icon m-state g-heart" aria-pressed={on} aria-label={on ? t('removeFav') : t('addFav')} data-tip="" onClick={() => toggleFav(p.id)}>
                  <i key={p.id}>
                    <SymFavorite fill={on} />
                  </i>
                  <Tip>{on ? t('removeFav') : t('addFav')}</Tip>
                </button>
                {canDownload && (
                  <button type="button" className="m-btn m-state g-dl" aria-label={t('downloadOriginalSize', { size: human(p.size) })} onClick={() => downloadOne(p)}>
                    <SymDownload />
                    {t('downloadOriginalSize', { size: human(p.size) })}
                  </button>
                )}
              </>
            );
          }}
        />
      )}

      {playing && (
        <Show
          photos={playing}
          chapters={filter === 'all' ? data.chapters : NONE}
          name={data.name}
          header={data.header}
          meta={meta}
          title={filter === 'all' ? undefined : filterName}
          label={(p) => photoLabel(p, playing.indexOf(p), playing.length)}
          onClose={closeShow}
        />
      )}

      {canDownload && (
        <ZipSheet galleryId={data.id} zip={zip} onPick={setZip} onClose={() => setZip(null)} onStart={() => say(t('started'))} sets={{ all: data.photos, favs: data.photos.filter((p) => favs.has(p.id)), sel: picked }} />
      )}

      <Sheet open={options} onClose={() => setOptions(false)} label={tm('options')} className="g-options">
        <h2 className="t-title-l em">{t('sizeLabel')}</h2>
        <label className="sizer">
          <SymImage />
          <input {...sizeProps} />
          <SymImage />
        </label>
        <h2 className="t-title-l em" id="g-sort">
          {t('sortLabel')}
        </h2>
        <div className="m-list" role="radiogroup" aria-labelledby="g-sort">
          {sorts.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={sortBy === s} className="m-item m-state" onClick={() => changeSort(s)}>
              <span className="grow t-title-m">{sortName(s)}</span>
              {sortBy === s && <SymCheck />}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}

/** The row of chapters. What does not fit is reached with a finger, and with a mouse through the arrows at its ends. */
function Chapters({ at, children }: { at: string; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ l: false, r: false });
  const look = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const l = el.scrollLeft > 4;
    const r = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
    setMore((m) => (m.l === l && m.r === r ? m : { l, r }));
  }, []);
  useEffect(() => {
    if (!row.current) return;
    const ro = new ResizeObserver(look);
    ro.observe(row.current);
    return () => ro.disconnect();
  }, [look]);
  // the chosen one is always in sight
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: calm() ? 'instant' : 'smooth' });
  }, [at]);
  const go = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.7, behavior: calm() ? 'instant' : 'smooth' });
  return (
    <div className="g-chips" data-l={more.l || undefined} data-r={more.r || undefined}>
      <div ref={row} className="m-chips row" role="group" onScroll={look}>
        {children}
      </div>
      {/* the keyboard goes through the chips themselves */}
      <button type="button" className="m-icon m-state prev" aria-hidden="true" tabIndex={-1} onClick={() => go(-1)}>
        <SymChevronLeft />
      </button>
      <button type="button" className="m-icon m-state next" aria-hidden="true" tabIndex={-1} onClick={() => go(1)}>
        <SymChevronRight />
      </button>
    </div>
  );
}

/** The button of the downloads on a phone, which unfolds into what can be downloaded. */
function Downloads({ favs, onZip, onSelect }: { favs: number; onZip: (z: ZipSet) => void; onSelect: () => void }) {
  const t = useTranslations('gallery');
  const tm = useTranslations('m3.gallery');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const items = () => [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  useEffect(() => {
    if (!open) return;
    items()[0]?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);
  const ways = [
    { icon: <SymFolderZip />, label: t('downloadAlbum'), go: () => onZip('all') },
    ...(favs ? [{ icon: <SymFavorite fill />, label: t('zipFavs', { count: favs }), go: () => onZip('favs') }] : []),
    { icon: <SymCheckCircle />, label: tm('choose'), go: onSelect },
  ];
  return (
    <div
      ref={box}
      className="g-fab"
      onKeyDown={(e) => {
        if (!open) return;
        const list = items();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 }[e.key];
        if (to !== undefined) {
          e.preventDefault();
          list[(to + list.length) % list.length]?.focus();
        } else if (e.key === 'Escape') {
          setOpen(false);
          box.current?.querySelector<HTMLElement>('.m-fab')?.focus();
        } else if (e.key === 'Tab') setOpen(false);
      }}
    >
      {open && (
        <div className="ways" role="menu" aria-label={tm('downloads')}>
          {ways.map((w, i) => (
            <button
              key={w.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="way m-state"
              style={{ '--i': ways.length - 1 - i } as React.CSSProperties}
              onClick={() => {
                setOpen(false);
                w.go();
              }}
            >
              {w.icon}
              {w.label}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="m-fab m-state" aria-haspopup="menu" aria-expanded={open} aria-label={open ? tm('downloadsClose') : tm('downloads')} onClick={() => setOpen((o) => !o)}>
        <span className="swap" aria-hidden="true">
          <SymDownload />
          <SymAdd />
        </span>
      </button>
    </div>
  );
}
