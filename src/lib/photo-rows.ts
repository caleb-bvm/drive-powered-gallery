/*
 * Splits photos into rows where each photo keeps its own shape and every row
 * is filled edge to edge. A row's height is its width divided by the sum of
 * its ratios, so rows look alike when their sums are alike: this picks the
 * split whose rows are, together, nearest the target. Order never changes.
 */

export const ratioOf = (img: { w: number; h: number }) => (img.w > 0 && img.h > 0 ? img.w / img.h : 1.5);

export interface PhotoRow {
  /** Positions in the list the rows were made from. */
  items: number[];
  /** Sum of the ratios in the row. */
  sum: number;
}

export function photoRows(ratios: number[], target = 2.4): PhotoRow[] {
  const n = ratios.length;
  // best[i]: lowest cost of laying out the first i photos, and where the last row starts
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= n; end++) {
    let sum = 0;
    let pick = { cost: Infinity, from: end - 1 };
    for (let from = end - 1; from >= 0; from--) {
      sum += ratios[from];
      const cost = best[from].cost + Math.log(sum / target) ** 2;
      if (cost < pick.cost) pick = { cost, from };
      if (sum > target * 4) break;
    }
    best.push(pick);
  }
  const rows: PhotoRow[] = [];
  for (let end = n; end > 0; end = best[end].from) {
    const items = Array.from({ length: end - best[end].from }, (_, k) => best[end].from + k);
    rows.unshift({ items, sum: items.reduce((s, i) => s + ratios[i], 0) });
  }
  return rows;
}
