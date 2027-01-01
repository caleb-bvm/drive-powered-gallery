/*
 * Springs for what follows a finger, where CSS can't: they start from the speed
 * the finger had and can be caught half way. The numbers are the motion tokens of
 * Material 3 Expressive (damping ratio and stiffness).
 */
export const SPRINGS = {
  fast: { damping: 0.6, stiffness: 800 },
  default: { damping: 0.8, stiffness: 380 },
  slow: { damping: 0.8, stiffness: 200 },
  /** Without a bounce. */
  flat: { damping: 1, stiffness: 500 },
} as const;

/** The visitor asked their device for less motion. */
export const calm = () => typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Spring {
  from: number;
  to: number;
  /** Units per second at the start. */
  velocity?: number;
  spring?: { damping: number; stiffness: number };
  /** How near counts as arrived, in the same units. */
  near?: number;
  onMove: (value: number, velocity: number) => void;
  onEnd?: () => void;
}

/** Starts moving and returns what stops it, which gives back the speed it had. */
export function springTo({ from, to, velocity = 0, spring = SPRINGS.default, near = 0.5, onMove, onEnd }: Spring): () => number {
  if (calm()) {
    onMove(to, 0);
    onEnd?.();
    return () => 0;
  }
  const w = Math.sqrt(spring.stiffness);
  const c = 2 * spring.damping * w;
  let x = from - to;
  let v = velocity;
  let last = performance.now();
  let id = requestAnimationFrame(function step(now) {
    // small fixed steps: the same movement at 60 and at 120 frames, and after a stall
    let left = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (left > 0) {
      const dt = Math.min(left, 0.004);
      v += (-spring.stiffness * x - c * v) * dt;
      x += v * dt;
      left -= dt;
    }
    if (Math.abs(x) < near && Math.abs(v) < near * 10) {
      id = 0;
      onMove(to, 0);
      onEnd?.();
      return;
    }
    onMove(to + x, v);
    id = requestAnimationFrame(step);
  });
  return () => {
    if (id) cancelAnimationFrame(id);
    id = 0;
    return v;
  };
}

/** The speed of a finger, from its last moves. */
export function tracker() {
  let list: { t: number; v: number }[] = [];
  return {
    add(v: number) {
      const t = performance.now();
      list = [...list.filter((x) => t - x.t < 100), { t, v }];
    },
    /** Units per second. */
    speed() {
      const a = list[0];
      const b = list[list.length - 1];
      return a && b && b.t - a.t > 8 && performance.now() - b.t < 60 ? ((b.v - a.v) / (b.t - a.t)) * 1000 : 0;
    },
  };
}
