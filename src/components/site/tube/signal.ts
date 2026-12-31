/*
 * What the picture tube is receiving. The page says when it changes channel and
 * the light of the glass (light.ts) draws it.
 */

/** Going to another page: static comes in and stays until the page is here. */
let left = -Infinity;
let arrived = -Infinity;
/** A change of photo in the slideshow: a short disturbance, far fainter. */
let hopped = -Infinity;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

const IN = 90;
const HOLD = 170;
const OUT = 420;
const HOP = 460;
/** A page that never arrives must not leave the screen without a picture. */
const LOST = 5000;

export function leave() {
  const now = performance.now();
  if (now - left > LOST || arrived > left) left = now;
  tell();
}
export function arrive() {
  const now = performance.now();
  // the back button gives no notice
  if (arrived >= left) left = now - IN;
  arrived = now;
  tell();
}
export function hop() {
  hopped = performance.now();
  tell();
}
export function onSignal(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** How much static there is now, 0 to 1, and how strong the disturbance of a change of photo. */
export function signal(now: number) {
  const end = arrived >= left ? Math.max(arrived, left + IN + HOLD) : left + LOST;
  const come = Math.min(1, Math.max(0, (now - left) / IN));
  const go = Math.min(1, Math.max(0, (now - end) / OUT));
  const h = (now - hopped) / HOP;
  return { noise: come * (1 - go) ** 2, hop: h >= 0 && h < 1 ? 1 - h : 0, busy: go < 1 || (h >= 0 && h < 1) };
}
