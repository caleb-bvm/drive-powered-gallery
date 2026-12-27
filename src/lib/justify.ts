/*
 * Justified rows for the client gallery: photos keep their order, left to
 * right and top to bottom, and every row, the last one included, fills the
 * width at one shared height near the target. Pure function, so it can be tested.
 */
import { photoRows } from './photo-rows.ts';

export interface Box {
  w: number;
  h: number;
}

/** maxH: one or two photos alone don't make a giant row; past this height they are cropped instead. */
export function justify(items: { w: number; h: number }[], width: number, target: number, gap: number, maxH = target * 2.4): Box[] {
  if (width <= 0 || !items.length) return [];
  const ratios = items.map(({ w, h }) => (w > 0 && h > 0 ? Math.min(4, Math.max(0.25, w / h)) : 1.5));
  const out: Box[] = [];
  for (const row of photoRows(ratios, width / target)) {
    const room = width - gap * (row.items.length - 1);
    const h = Math.round(Math.min(maxH, room / row.sum));
    let used = 0;
    row.items.forEach((i, k) => {
      // The last photo takes the remainder, so rounding never wraps the row.
      const w = k === row.items.length - 1 ? Math.max(1, Math.floor(room - used)) : Math.floor((room * ratios[i]) / row.sum);
      used += w;
      out.push({ w, h });
    });
  }
  return out;
}
