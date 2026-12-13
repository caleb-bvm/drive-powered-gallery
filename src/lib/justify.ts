/*
 * Justified rows for the client gallery: photos keep their order, left to
 * right and top to bottom; every row fills the width at one shared height,
 * close to the target. The last row keeps the target height and is not
 * stretched. Pure function, so it can be tested.
 */

export interface Box {
  w: number;
  h: number;
}

export function justify(items: { w: number; h: number }[], width: number, target: number, gap: number): Box[] {
  const out: Box[] = [];
  if (width <= 0 || !items.length) return out;
  const ratio = (i: number) => {
    const { w, h } = items[i];
    return w > 0 && h > 0 ? Math.min(4, Math.max(0.25, w / h)) : 1.5;
  };
  // A lone very wide photo should not make a giant row.
  const maxH = target * 1.6;
  let start = 0;
  while (start < items.length) {
    let sum = 0;
    let end = start;
    let best = -1;
    let bestH = 0;
    for (; end < items.length; end++) {
      sum += ratio(end);
      const n = end - start + 1;
      const h = (width - gap * (n - 1)) / sum;
      if (h <= target) {
        // Choose between this row and one photo fewer, whichever is nearer the target.
        if (best >= start && bestH - target < target - h) end = best;
        else bestH = h;
        best = end;
        break;
      }
      best = end;
      bestH = h;
    }
    if (end >= items.length) {
      // The last row: target height, not stretched (unless it overflows).
      const n = items.length - start;
      let s = 0;
      for (let i = start; i < items.length; i++) s += ratio(i);
      const h = Math.min(target, (width - gap * (n - 1)) / s);
      for (let i = start; i < items.length; i++) out.push({ w: Math.floor(ratio(i) * h), h: Math.round(h) });
      break;
    }
    const n = best - start + 1;
    const h = Math.min(maxH, bestH);
    const rowH = Math.round(h);
    let used = 0;
    for (let i = start; i <= best; i++) {
      if (i < best || h < bestH) {
        const w = Math.floor(ratio(i) * h);
        out.push({ w, h: rowH });
        used += w;
      } else {
        // The last photo takes the remainder, so rounding never wraps the row.
        out.push({ w: Math.max(1, Math.floor(width - gap * (n - 1) - used)), h: rowH });
      }
    }
    start = best + 1;
  }
  return out;
}
