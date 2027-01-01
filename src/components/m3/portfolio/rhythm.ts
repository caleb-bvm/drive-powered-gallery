/*
 * Photos in rows that fill the width edge to edge, each with its own shape and always in
 * their order. What makes the rhythm is that the rows take turns: after one of a
 * few large photos comes one of more and smaller ones. The height of a row is its
 * width over the sum of its ratios, so each turn is a sum to come near to.
 */

/** Where a photo goes in its row: its part of the width, how many gaps the row has, and the part that goes before it of the room it may leave, so that the row stays together in the middle. */
export interface Spot {
  part: number;
  gaps: number;
  before: number;
}

/** The photo number `k` of a row of `n`, whose ratios add up to `sum`. */
export const spot = (ratio: number, sum: number, k: number, n: number): Spot => ({ part: ratio / sum, gaps: n - 1, before: n > 1 ? 1 - k / (n - 1) : 0.5 });

/** The turns on phones, on tablets, on wide pages and on very wide ones. */
export const TURNS = { phone: [1.5, 1.35, 2.5], medium: [3.4, 2.1, 2.9], wide: [3.3, 4.4, 2.1], ultra: [4.6, 3, 3.9] };

/** A spot as the styles read it, under a letter for each width of page. */
export const place = (k: string, { part, gaps, before }: Spot) => ({ [`--p${k}`]: part.toFixed(6), [`--g${k}`]: gaps, [`--b${k}`]: +before.toFixed(3) });

export function rhythm(ratios: number[], turns: number[]): Spot[] {
  const n = ratios.length;
  const k = turns.length;
  const most = Math.max(...turns) * 3;
  // best[i][t]: the lowest cost of the first i photos when the next row is the turn t
  const best: { cost: number; from: number }[][] = Array.from({ length: n + 1 }, () => turns.map(() => ({ cost: Infinity, from: 0 })));
  best[0][0].cost = 0;
  for (let end = 1; end <= n; end++) {
    for (let from = end - 1, sum = 0; from >= 0; from--) {
      sum += ratios[from];
      if (sum > most && from < end - 1) break;
      for (let t = 0; t < k; t++) {
        const cost = best[from][t].cost + Math.log(sum / turns[t]) ** 2;
        const next = best[end][(t + 1) % k];
        if (cost < next.cost) best[end][(t + 1) % k] = { cost, from };
      }
    }
  }
  const out = Array<Spot>(n);
  let t = best[n].reduce((low, b, i) => (b.cost < best[n][low].cost ? i : low), 0);
  for (let end = n; end > 0; ) {
    const { from } = best[end][t];
    const sum = ratios.slice(from, end).reduce((a, r) => a + r, 0);
    for (let i = from; i < end; i++) out[i] = spot(ratios[i], sum, i - from, end - from);
    end = from;
    t = (t - 1 + k) % k;
  }
  return out;
}
