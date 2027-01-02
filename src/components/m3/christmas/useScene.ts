'use client';

/*
 * Plays a drawing on a canvas while it is on screen. The rail opens and closes
 * beside the page: what stays still is painted again once the size has settled,
 * and not at each step of that spring.
 */
import { useEffect, type RefObject } from 'react';
import { calm } from '../spring';
import type { C2 } from './art';

export interface Scene {
  /** `t` in seconds since it began, `dt` since the last frame. With less motion asked for it is called once, with `still`. */
  draw(c: C2, t: number, dt: number, still: boolean): void;
}

/** How long the size has to hold before the scene is made again. */
const SETTLED = 160;

export function useScene(canvas: RefObject<HTMLCanvasElement | null>, make: (w: number, h: number, k: number) => Scene) {
  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!el || !c) return;
    const phone = window.matchMedia('(pointer: coarse)').matches;
    const still = calm();
    let [w, h, k] = [0, 0, 1];
    let scene: Scene | null = null;
    let [raf, last, t, later] = [0, 0, 0, 0];
    let seen = false;
    const covered = () => document.hidden || !!document.querySelector('dialog[open]');
    const paint = (dt: number) => {
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, w, h);
      scene?.draw(c, t, dt, still);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    };
    const frame = (now: number) => {
      raf = 0;
      if (!seen || covered()) return void (last = 0);
      raf = requestAnimationFrame(frame);
      // lights fade slowly: half the pictures are enough on a phone
      if (last && now - last < (phone ? 30 : 15)) return;
      const dt = last ? Math.min(0.06, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;
      paint(dt);
    };
    const wake = () => {
      if (!still && seen && scene && !raf && !covered()) raf = requestAnimationFrame(frame);
    };
    const fit = () => {
      const [nw, nh] = [el.clientWidth, el.clientHeight];
      if (!nw || !nh || (nw === w && nh === h)) return;
      [w, h] = [nw, nh];
      k = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      scene = make(w, h, k);
      paint(0);
      wake();
    };
    const size = new ResizeObserver(() => {
      window.clearTimeout(later);
      if (!scene) fit();
      else later = window.setTimeout(fit, SETTLED);
    });
    const eye = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        wake();
      },
      { rootMargin: '80px' },
    );
    size.observe(el);
    eye.observe(el);
    // whatever covers the page tells nobody when it leaves
    const nap = setInterval(wake, 500);
    document.addEventListener('visibilitychange', wake);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(later);
      clearInterval(nap);
      size.disconnect();
      eye.disconnect();
      document.removeEventListener('visibilitychange', wake);
    };
    // each scene is made of constants: the first one serves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
