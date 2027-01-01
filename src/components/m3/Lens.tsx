'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SymAdd, SymChevronLeft, SymChevronRight, SymClose, SymRemove } from './icons';
import { calm, springTo, SPRINGS, tracker } from './spring';
import { Tip } from './Tip';

/*
 * A photo on the whole screen. It grows out of its place on the page and goes back to
 * it; a finger drags it to the next one, pulls it down to close, pinches or taps
 * twice to look closer, and lets go of it with the speed it had. With a mouse: the
 * wheel and a click. With a keyboard: arrows, +, -, 0, Home, End and Escape.
 */

export interface LensPhoto {
  id: string;
  w: number;
  h: number;
  /** The one the page already has, shown until the large one is in. */
  sm: string;
  lg: string;
  alt: string;
}

const MAX = 4;
const TAP = 2.5;
const GAP = 24;
/** How much of what goes past an edge follows the finger. */
const RUBBER = 0.35;

interface View {
  s: number;
  x: number;
  y: number;
}
interface Box {
  W: number;
  H: number;
  ox: number;
  oy: number;
  iw: number;
  ih: number;
}
type Mode = 'idle' | 'wait' | 'pan' | 'turn' | 'pull' | 'pinch';

/** How long it takes to go back to its place, and how. */
const HOME: KeyframeAnimationOptions = { duration: 380, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' };

const mod = (n: number, m: number) => ((n % m) + m) % m;
const between = (a: number, x: number, b: number) => Math.min(b, Math.max(a, x));

/** The photo as it looks inside its tile, as a transform and a cut of the large one, and that cut once it is whole. */
function asTile(tile: HTMLElement, b: Box) {
  const r = tile.getBoundingClientRect();
  const img = tile.matches('img') ? tile : tile.querySelector('img');
  const cs = getComputedStyle(img ?? tile);
  const [fx, fy] = cs.objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  const k = Math.max(r.width / b.iw, r.height / b.ih);
  // in a carousel the item may be folded at an edge, with its photo a little to one side
  const fold = tile.closest<HTMLElement>('.m-caro li')?.style;
  const of = (name: string) => parseFloat(fold?.getPropertyValue(name) ?? '') || 0;
  const left = (r.width - b.iw * k) * (fx ?? 0.5) + of('--shift');
  const top = (r.height - b.ih * k) * (fy ?? 0.5);
  const transform = `translate3d(${r.left + left - b.ox}px, ${r.top + top - b.oy}px, 0) scale(${k})`;
  // a tile cut in one of the shapes: the same outline, which opens until the photo is whole
  const shape = getComputedStyle(tile).clipPath.match(/^polygon\((.+)\)$/)?.[1].split(',');
  if (shape) {
    const at = shape.map((p) => p.trim().split(/\s+/).map((v, i) => (v.endsWith('%') ? (parseFloat(v) / 100) * (i ? r.height : r.width) : parseFloat(v))));
    const points = (list: number[][]) => `polygon(${list.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    return {
      tile: { transform, clipPath: points(at.map(([x, y]) => [(x - left) / k, (y - top) / k])) },
      // each point goes on in its direction, past the edge so that no corner is cut
      whole: points(
        at.map(([x, y]) => {
          const dx = x - r.width / 2 || 0.01;
          const dy = y - r.height / 2 || 0.01;
          const out = Math.min(b.iw / Math.abs(dx), b.ih / Math.abs(dy)) * 0.54;
          return [b.iw / 2 + dx * out, b.ih / 2 + dy * out];
        }),
      ),
    };
  }
  const radius = fold ? of('--round') : parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0;
  return {
    tile: { transform, clipPath: `inset(${-top / k}px ${(b.iw * k + left - r.width + of('--right')) / k}px ${(b.ih * k + top - r.height) / k}px ${(of('--left') - left) / k}px round ${radius / k}px)` },
    whole: 'inset(0px 0px 0px 0px round 0px)',
  };
}

/** Moves the page until the middle of the photo is in it, and then goes on. */
const bring = (tile: HTMLElement, then: () => void) => {
  const r = tile.getBoundingClientRect();
  const middle = r.top + r.height / 2;
  if (middle > 80 && middle < window.innerHeight - 64) return then();
  tile.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  // what moves with the scroll is in its new place one frame later
  requestAnimationFrame(() => requestAnimationFrame(then));
};

/** Whether the photo of the page is there to go back to. */
const inSight = (tile: HTMLElement) => {
  const r = tile.getBoundingClientRect();
  return r.width >= 8 && r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight;
};

export function Lens({
  photos,
  index,
  onIndex,
  onClose,
  label,
  caption,
  actions,
  tileOf,
  onKey,
  help,
  leaving,
}: {
  photos: LensPhoto[];
  index: number;
  onIndex: (n: number) => void;
  /** Called once it has gone back to its place. */
  onClose: () => void;
  label?: string;
  caption?: (n: number) => { title?: string; meta?: string };
  /** Buttons for the toolbar: m-icon or m-btn. */
  actions?: (n: number) => React.ReactNode;
  /** The photo in the page, where it comes from and goes back to. */
  tileOf?: (n: number) => HTMLElement | null;
  /** More keys. Returns true for the ones it used. */
  onKey?: (key: string) => boolean;
  /** How it is used, for screen readers, when it has keys of its own. */
  help?: string;
  /** Asks it to go back to its place and close, as when the phone's Back button is pressed. */
  leaving?: boolean;
}) {
  const t = useTranslations('gallery');
  const total = photos.length;
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const panes = useRef(new Map<number, HTMLDivElement>());
  const [size, setSize] = useState<{ W: number; H: number; top: number; bottom: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [bare, setBare] = useState(false);

  // The place in an endless row of photos; `index` is that place within the list.
  const [pos, setPos] = useState(index);
  const posNow = useRef(pos);
  posNow.current = pos;
  useEffect(() => {
    if (total && mod(posNow.current, total) !== index) setPos((p) => p + index - mod(p, total));
  }, [index, total]);

  const view = useRef<View>({ s: 1, x: 0, y: 0 });
  /** How far the row is from its place, sideways. */
  const shift = useRef(0);
  const moving = useRef<(() => number)[]>([]);
  const halt = () => {
    moving.current.forEach((f) => f());
    moving.current = [];
  };

  const boxOf = useCallback(
    (p: number): Box | null => {
      const photo = photos[mod(p, total || 1)];
      if (!size || !photo) return null;
      const { W, H, top, bottom } = size;
      const ah = Math.max(1, H - top - bottom);
      const k = Math.min(W / photo.w, ah / photo.h);
      const iw = photo.w * k;
      const ih = photo.h * k;
      return { W, H, iw, ih, ox: (W - iw) / 2, oy: top + (ah - ih) / 2 };
    },
    [photos, size, total],
  );
  const box = useRef<Box | null>(null);
  box.current = boxOf(pos);

  const paint = () => {
    const el = panes.current.get(posNow.current);
    const { s, x, y } = view.current;
    if (el) el.style.transform = s === 1 && !x && !y ? '' : `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    setScale((was) => (Math.abs(was - s) < 0.005 ? was : s));
  };
  const slide = () => {
    if (track.current) track.current.style.transform = shift.current ? `translate3d(${shift.current}px, 0, 0)` : '';
  };

  /** Where the photo may rest at this zoom: covering the screen, or centred if it is smaller. */
  const rest = ({ s, x, y }: View): View => {
    const b = box.current;
    if (!b) return { s, x, y };
    const axis = (v: number, o: number, len: number, room: number) => (len * s <= room ? (len - len * s) / 2 : between(room - len * s - o, v, -o));
    return { s, x: axis(x, b.ox, b.iw, b.W), y: axis(y, b.oy, b.ih, b.H) };
  };
  const loose = (v: View): View => {
    const r = rest(v);
    return { s: v.s, x: r.x + (v.x - r.x) * RUBBER, y: r.y + (v.y - r.y) * RUBBER };
  };
  /** At this zoom, with the point (px, py) of the screen still. */
  const around = (from: View, s: number, px: number, py: number): View => {
    const b = box.current!;
    const k = s / from.s;
    return { s, x: px - b.ox - (px - b.ox - from.x) * k, y: py - b.oy - (py - b.oy - from.y) * k };
  };
  const settle = (to: View, spring: { damping: number; stiffness: number } = SPRINGS.default, speed = { x: 0, y: 0 }) => {
    halt();
    const from = { ...view.current };
    const end = rest(to);
    const run = (k: keyof View, velocity: number, near: number) =>
      springTo({
        from: from[k],
        to: end[k],
        velocity,
        spring,
        near,
        onMove: (v) => {
          view.current = { ...view.current, [k]: v };
          paint();
        },
      });
    moving.current = [run('s', 0, 0.002), run('x', speed.x, 0.3), run('y', speed.y, 0.3)];
    // whatever was left of a change of photo ends too
    if (shift.current) moving.current.push(line());
  };
  /** The row back to its place. */
  const line = (velocity = 0) =>
    springTo({
      from: shift.current,
      to: 0,
      velocity,
      onMove: (v) => {
        shift.current = v;
        slide();
      },
    });
  const zoom = (s: number, px?: number, py?: number) => {
    const b = box.current;
    if (!b) return;
    const to = between(1, s, MAX);
    settle(to === 1 ? { s: 1, x: 0, y: 0 } : around(view.current, to, px ?? b.W / 2, py ?? b.H / 2));
  };

  /* ---- to another photo ---- */
  const turn = useCallback(
    (d: number, speed = 0) => {
      if (total < 2 || !d) return;
      halt();
      const old = panes.current.get(posNow.current);
      if (old) {
        // one that was near goes back to its size as it leaves
        if (view.current.s > 1.01 && !calm()) old.animate([{ transform: old.style.transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        old.style.transform = '';
      }
      view.current = { s: 1, x: 0, y: 0 };
      setScale(1);
      const W = size?.W ?? window.innerWidth;
      const near = Math.abs(d) === 1;
      // pressed faster than it moves, it never gets further behind than the photos drawn beside it
      shift.current = near ? between(-2 * (W + GAP), shift.current + d * (W + GAP), 2 * (W + GAP)) : 0;
      launch.current = near ? speed : null;
      const next = posNow.current + d;
      setPos(next);
      onIndex(mod(next, total));
    },
    [onIndex, size, total],
  );
  const launch = useRef<number | null>(null);
  useLayoutEffect(() => {
    slide();
    if (launch.current === null) return;
    const velocity = launch.current;
    launch.current = null;
    if (calm()) {
      shift.current = 0;
      return slide();
    }
    moving.current = [line(velocity)];
  }, [pos]);

  /* ---- out of the page and back into it ---- */
  const hidden = useRef<HTMLElement | null>(null);
  const hide = (el: HTMLElement | null) => {
    if (hidden.current) hidden.current.style.visibility = '';
    hidden.current = el;
    if (el) el.style.visibility = 'hidden';
  };
  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    halt();
    const d = dialog.current;
    const pane = panes.current.get(posNow.current);
    const b = box.current;
    const end = () => {
      hide(null);
      onClose();
    };
    d?.classList.add('closing');
    // caught between two photos: only this one goes back, from where it is
    view.current = { ...view.current, x: view.current.x + shift.current };
    shift.current = 0;
    if (pane) pane.style.transform = `translate3d(${view.current.x}px, ${view.current.y}px, 0) scale(${view.current.s})`;
    slide();
    const tile = tileOf?.(mod(posNow.current, total)) ?? null;
    const go = () => {
      back.current?.animate([{ opacity: getComputedStyle(back.current).opacity }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      if (calm() || !pane || !b) return end();
      if (!tile || !inSight(tile)) {
        pane.animate([{ opacity: 1 }, { opacity: 0, scale: '0.9' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished.then(end, end);
        return;
      }
      hide(tile);
      const to = asTile(tile, b);
      pane.animate([{ transform: getComputedStyle(pane).transform, clipPath: to.whole }, to.tile], HOME).finished.then(end, end);
    };
    if (!tile) return go();
    bring(tile, go);
  }, [onClose, tileOf, total]);
  useEffect(() => {
    if (leaving) close();
  }, [leaving, close]);

  /** Closed from outside (the Back button): there is no dialog any more, so a copy of the photo goes back to its place. */
  const flyHome = (tile: HTMLElement) => {
    const pane = panes.current.get(posNow.current);
    const b = box.current;
    if (!pane || !b) return;
    if (calm()) return bring(tile, () => {});
    const veil = document.createElement('div');
    veil.className = 'm-lens m-dark ghost';
    veil.setAttribute('aria-hidden', 'true');
    const ground = back.current!.cloneNode() as HTMLElement;
    const copy = pane.cloneNode(true) as HTMLElement;
    const { s, x, y } = view.current;
    const at = `translate3d(${x + shift.current}px, ${y}px, 0) scale(${s})`;
    copy.style.transform = at;
    veil.append(ground, copy);
    document.body.append(veil);
    const end = () => {
      tile.style.visibility = '';
      veil.remove();
      focusOn(tile);
    };
    tile.style.visibility = 'hidden';
    bring(tile, () => {
      if (!inSight(tile)) return end();
      const to = asTile(tile, b);
      ground.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      copy.animate([{ transform: at, clipPath: to.whole }, to.tile], HOME).finished.then(end, end);
    });
  };
  const before = useRef<HTMLElement | null>(null);
  /** The focus goes to the photo it was on, or where it was before. */
  const focusOn = (tile: HTMLElement | null) => {
    const on = document.activeElement;
    // the browser may have given it back to what opened the viewer, which was another photo
    if (on && on !== document.body && on !== before.current && !dialog.current?.contains(on)) return;
    const of = tile?.closest<HTMLElement>('a, button') ?? tile?.querySelector<HTMLElement>('a, button') ?? before.current;
    of?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const d = dialog.current;
    if (!d) return;
    before.current = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    // the page behind stays still, and as wide as it was without its scrollbar
    const html = document.documentElement;
    const was = { overflow: html.style.overflow, pad: html.style.paddingRight };
    const bar = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    if (bar) html.style.paddingRight = `${bar}px`;
    const measure = () => {
      const cs = getComputedStyle(d);
      setSize({ W: d.clientWidth, H: d.clientHeight, top: parseFloat(cs.getPropertyValue('--top')) || 0, bottom: parseFloat(cs.getPropertyValue('--bottom')) || 0 });
    };
    measure();
    const ro = new ResizeObserver(() => {
      if (closing.current) return;
      halt();
      view.current = { s: 1, x: 0, y: 0 };
      shift.current = 0;
      measure();
    });
    ro.observe(d);
    return () => {
      ro.disconnect();
      halt();
      hide(null);
      html.style.overflow = was.overflow;
      html.style.paddingRight = was.pad;
      if (!opened.current) return;
      const tile = live.current.tileOf?.(mod(posNow.current, live.current.total)) ?? null;
      if (!closing.current && tile) live.current.flyHome(tile);
      // once the dialog is out of the page, which comes right after this
      queueMicrotask(() => focusOn(tile));
    };
  }, []);

  const opened = useRef(false);
  const live = useRef({ tileOf, total, flyHome });
  live.current = { tileOf, total, flyHome };
  useLayoutEffect(() => {
    const b = box.current;
    const pane = panes.current.get(posNow.current);
    if (!size || !b || !pane) return;
    paint();
    slide();
    if (opened.current) return;
    opened.current = true;
    const tile = tileOf?.(mod(posNow.current, total));
    if (calm()) return;
    const easing = getComputedStyle(document.documentElement).getPropertyValue('--spring-default-spatial').replace(/^\s*[\d.]+m?s\s*/, '') || 'ease-out';
    const duration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--spring-default-spatial-time')) || 500;
    if (tile && inSight(tile)) {
      const from = asTile(tile, b);
      pane.animate([from.tile, { transform: 'none', clipPath: from.whole }], { duration, easing });
    }
    else pane.animate([{ opacity: 0, scale: '0.86' }, { opacity: 1, scale: '1' }], { duration, easing });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  // the place it came from stays empty while the photo is out
  useEffect(() => {
    if (!closing.current) hide(tileOf?.(mod(pos, total)) ?? null);
  }, [pos, tileOf, total]);

  // the neighbours, ready before they are asked for
  useEffect(() => {
    for (const d of [1, -1, 2]) {
      const p = photos[mod(pos + d, total || 1)];
      if (p) new Image().src = p.lg;
    }
  }, [pos, photos, total]);

  /* ---- keys and wheel ---- */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || closing.current) return;
      // a sheet or a menu opened over the photo has its own keys
      const host = (e.target as Element | null)?.closest?.('dialog, [role="menu"]');
      if (host && host !== dialog.current) return;
      const at = mod(posNow.current, total);
      const k = e.key;
      if (k === 'ArrowLeft') turn(-1);
      else if (k === 'ArrowRight') turn(1);
      else if (k === 'Home') turn(-at);
      else if (k === 'End') turn(total - 1 - at);
      else if (k === 'Escape') close();
      else if (k === '+' || k === '=') zoom(view.current.s * 1.6);
      else if (k === '-' || k === '_') zoom(view.current.s / 1.6);
      else if (k === '0') zoom(1);
      else if (!onKey?.(k)) return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const on = (e: WheelEvent) => {
      e.preventDefault();
      // while a photo comes in, or a finger holds it, the wheel waits
      if (!box.current || closing.current || shift.current || pts.current.size) return;
      halt();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const s = between(1, view.current.s * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002)), MAX);
      view.current = rest(s <= 1.01 ? { s: 1, x: 0, y: 0 } : around(view.current, s, e.clientX, e.clientY));
      paint();
    };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  });

  /* ---- fingers and mouse ---- */
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef({ mode: 'idle' as Mode, x: 0, y: 0, t: 0, touch: false, from: { s: 1, x: 0, y: 0 } as View, shift: 0, d: 1, mx: 0, my: 0 });
  const speed = useRef({ x: tracker(), y: tracker() });
  const tap = useRef({ t: 0, x: 0, y: 0, id: 0 as ReturnType<typeof setTimeout> | 0 });

  const hold = (x: number, y: number, mode: Mode) => {
    speed.current = { x: tracker(), y: tracker() };
    g.current = { ...g.current, mode, x, y, from: { ...view.current }, shift: shift.current };
  };
  const unpull = () => {
    dialog.current!.classList.remove('pulled');
    back.current!.style.opacity = '';
  };
  const pinch = () => {
    const [a, b] = [...pts.current.values()];
    // a swipe or a pull that became a pinch
    if (shift.current) {
      shift.current = 0;
      slide();
    }
    unpull();
    hold(0, 0, 'pinch');
    g.current.d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    g.current.mx = (a.x + b.x) / 2;
    g.current.my = (a.y + b.y) / 2;
  };

  const down = (e: React.PointerEvent) => {
    if (closing.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stage.current!.setPointerCapture(e.pointerId);
    halt();
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      hold(e.clientX, e.clientY, shift.current ? 'turn' : 'wait');
      g.current.t = performance.now();
      g.current.touch = e.pointerType !== 'mouse';
    } else if (pts.current.size === 2) pinch();
  };

  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId) || closing.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = g.current;
    if (st.mode === 'pinch') {
      if (pts.current.size < 2) return;
      const [a, b] = [...pts.current.values()];
      const raw = (st.from.s * Math.hypot(a.x - b.x, a.y - b.y)) / st.d;
      const s = raw < 1 ? 1 - (1 - raw) * 0.6 : raw > MAX ? MAX + (raw - MAX) * RUBBER : raw;
      const v = around(st.from, s, st.mx, st.my);
      view.current = { s, x: v.x + (a.x + b.x) / 2 - st.mx, y: v.y + (a.y + b.y) / 2 - st.my };
      paint();
      return;
    }
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    speed.current.x.add(e.clientX);
    speed.current.y.add(e.clientY);
    if (st.mode === 'wait') {
      if (Math.hypot(dx, dy) < 8) return;
      st.mode = view.current.s > 1.01 ? 'pan' : Math.abs(dx) >= Math.abs(dy) ? 'turn' : st.touch && dy > 0 ? 'pull' : 'pan';
    }
    if (st.mode === 'pan') {
      view.current = loose({ s: st.from.s, x: st.from.x + dx, y: st.from.y + dy });
      paint();
    } else if (st.mode === 'turn') {
      shift.current = st.shift + (total > 1 ? dx : dx * RUBBER);
      slide();
    } else if (st.mode === 'pull') {
      const b = box.current!;
      const s = 1 - Math.min(0.4, Math.max(0, dy) / 1400);
      // it shrinks under the finger that holds it
      const v = around({ s: 1, x: 0, y: 0 }, s, st.x, st.y);
      view.current = { s, x: v.x + dx, y: v.y + Math.max(0, dy) };
      paint();
      back.current!.style.opacity = String(1 - Math.min(0.75, Math.max(0, dy) / (b.H * 0.6)));
      dialog.current!.classList.add('pulled');
    }
  };

  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    const st = g.current;
    const v = { x: speed.current.x.speed(), y: speed.current.y.speed() };
    if (closing.current) return;
    if (st.mode === 'pinch') {
      if (pts.current.size > 1) return pinch();
      // fingers never leave at once: what the first one leaves decides, and the other goes on only with a photo brought near
      const [p] = [...pts.current.values()];
      st.mode = 'idle';
      const s = view.current.s;
      if (s < 0.78 && e.type === 'pointerup') return close();
      if (p && s > 1.05 && s <= MAX) return hold(p.x, p.y, 'pan');
      const { x, y } = p ?? { x: e.clientX, y: e.clientY };
      return settle(s <= 1.05 ? { s: 1, x: 0, y: 0 } : around(view.current, Math.min(MAX, s), x, y));
    }
    if (pts.current.size) return;
    st.mode = 'idle';
    finish(e, v);
  };

  /** What the finger was doing when it left. Kept apart from `up`, which clears it. */
  const last = useRef<Mode>('idle');
  const finish = (e: React.PointerEvent, v: { x: number; y: number }) => {
    const st = g.current;
    const mode = last.current;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (mode === 'turn') {
      const W = box.current?.W ?? window.innerWidth;
      const far = shift.current + v.x * 0.12;
      // one that was caught on its way and not moved just arrives
      if (total > 1 && e.type === 'pointerup' && Math.abs(dx) > 8 && Math.abs(far) > W * 0.3 && Math.sign(far) === Math.sign(shift.current)) return turn(far < 0 ? 1 : -1, v.x);
      moving.current = [line(v.x)];
    } else if (mode === 'pull') {
      if (e.type === 'pointerup' && v.y > -200 && (dy > 110 || v.y > 700)) return close();
      unpull();
      settle({ s: 1, x: 0, y: 0 });
    } else if (mode === 'pan') {
      // it goes on a little with the speed it had
      const c = view.current;
      // a near photo pulled well past its edge gives way to the next one
      const past = c.x - rest(c).x;
      if (st.touch && total > 1 && e.type === 'pointerup' && Math.abs(past) > 80 * RUBBER && Math.abs(dx) > Math.abs(dy) * 1.5 && v.x * past > -200) return turn(past < 0 ? 1 : -1, v.x);
      settle({ s: c.s, x: c.x + v.x * 0.16, y: c.y + v.y * 0.16 }, SPRINGS.flat, v);
    } else if (mode === 'wait' && e.type === 'pointerup' && performance.now() - st.t < 400 && Math.hypot(dx, dy) < 8) {
      const onPhoto = !!(document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest('.pane');
      const closer = () => (view.current.s > 1.01 ? zoom(1) : zoom(TAP, e.clientX, e.clientY));
      if (!st.touch) return onPhoto ? closer() : close();
      const now = performance.now();
      if (now - tap.current.t < 300 && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 40) {
        clearTimeout(tap.current.id);
        tap.current.t = 0;
        closer();
      } else {
        // one touch leaves only the photo on the screen, another brings the rest back
        tap.current = { t: now, x: e.clientX, y: e.clientY, id: setTimeout(() => setBare((b) => !b), 300) };
      }
    }
  };
  const release = (e: React.PointerEvent) => {
    last.current = g.current.mode;
    up(e);
  };

  /** What shows until the large one is in: the file the page already has on the screen, or else the small one. */
  const files = useRef(new Map<string, string>());
  const quick = (n: number) => {
    const p = photos[n];
    const had = files.current.get(p.id);
    if (had) return had;
    const tile = tileOf?.(n);
    const img = tile?.matches('img') ? (tile as HTMLImageElement) : tile?.querySelector('img');
    const src = img?.complete && img.naturalWidth ? img.currentSrc || p.sm : p.sm;
    files.current.set(p.id, src);
    return src;
  };

  if (!total) return null;
  const at = mod(pos, total);
  const words = caption?.(at);
  const zoomed = scale > 1.01;

  return (
    <dialog
      ref={dialog}
      className={`m-lens m-dark${bare ? ' bare' : ''}`}
      aria-label={label ?? t('viewer')}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // the browser may close it without asking
      onClose={() => {
        if (closing.current) return;
        closing.current = true;
        hide(null);
        onClose();
      }}
    >
      <div ref={back} className="back" />
      <div
        ref={stage}
        className={zoomed ? 'stage zoomed' : 'stage'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onDragStart={(e) => e.preventDefault()}
      >
        <div ref={track} className="track">
          {(total > 1 ? [-2, -1, 0, 1, 2] : [0]).map((d) => {
            const p = photos[mod(pos + d, total)];
            const b = boxOf(pos + d);
            return (
              <div key={`${pos + d}:${p.id}`} className="slide" aria-hidden={d !== 0} style={{ transform: `translateX(${d * ((size?.W ?? 0) + GAP)}px)` }}>
                <div
                  className="pane"
                  ref={(el) => {
                    if (el) panes.current.set(pos + d, el);
                    else panes.current.delete(pos + d);
                  }}
                  style={b ? { left: b.ox, top: b.oy, width: b.iw, height: b.ih } : { visibility: 'hidden' }}
                >
                  <img src={quick(mod(pos + d, total))} alt="" draggable={false} decoding="sync" />
                  {Math.abs(d) < 2 && <Large src={p.lg} alt={d === 0 ? p.alt : ''} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="over top">
        <button type="button" className="m-icon tonal m-state" aria-label={t('close')} data-tip="" autoFocus onClick={close}>
          <SymClose />
          <Tip at="below">{t('close')}</Tip>
        </button>
        {total > 1 && (
          <span className="count t-label-l em" aria-live="polite">
            {t('of', { n: at + 1, total })}
          </span>
        )}
        <div className="m-seg zoom" role="group" aria-label={t('zoom')}>
          <button type="button" aria-label={t('zoomOut')} disabled={!zoomed} onClick={() => zoom(view.current.s / 1.6)}>
            <SymRemove />
          </button>
          <button type="button" className="pct" aria-label={t('zoomFit')} disabled={!zoomed} onClick={() => zoom(1)}>
            {Math.round(scale * 100)}%
          </button>
          <button type="button" aria-label={t('zoomIn')} disabled={scale >= MAX - 0.01} onClick={() => zoom(view.current.s * 1.6)}>
            <SymAdd />
          </button>
        </div>
      </div>

      {total > 1 && (
        <>
          <button type="button" className="m-icon tonal m m-state over side prev" aria-label={t('prev')} onClick={() => turn(-1)}>
            <SymChevronLeft />
          </button>
          <button type="button" className="m-icon tonal m m-state over side next" aria-label={t('next')} onClick={() => turn(1)}>
            <SymChevronRight />
          </button>
        </>
      )}

      <div className="over bottom">
        {words && (words.title || words.meta) && (
          <p className="words" key={at}>
            {words.title && <b className="t-title-m em">{words.title}</b>}
            {words.meta && <span className="t-body-m">{words.meta}</span>}
          </p>
        )}
        {actions && (
          <div className="m-toolbar" role="toolbar" aria-label={t('barLabel')}>
            {actions(at)}
          </div>
        )}
      </div>
      <p className="vh">{help ?? t('keysPlain')}</p>
    </dialog>
  );
}

/** The large one comes up over the small one once it is whole. */
function Large({ src, alt }: { src: string; alt: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth) setOn(true);
  }, []);
  return <img ref={ref} className={on ? 'lg on' : 'lg'} src={src} alt={alt} draggable={false} decoding="async" onLoad={() => setOn(true)} />;
}
