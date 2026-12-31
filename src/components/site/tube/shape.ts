/*
 * The outline of the picture tube. Every measure is in pixels of the screen, so
 * the corners are round and the sides bow the same on a phone and on a wide
 * monitor. The drawing (Screen.tsx) and the light (light.ts) share it.
 */

export interface Tube {
  /** the frame between the picture and the edge of the window, at the middle of a side */
  lip: number;
  /** how much further in the corners are than the middle of a side */
  bow: number;
  /** the radius of the corners */
  round: number;
}

/**
 * Draws the case with its hole for the picture, `top` pixels under the edge of the window.
 * It also runs as text before the first paint, so it can use nothing from outside itself.
 */
export function outline(w: number, h: number, top: number): Tube & { d: string } {
  const lip = Math.min(20, Math.max(6, w * 0.0085));
  const bow = Math.min(26, Math.max(5, w * 0.011));
  const round = Math.min(64, Math.max(22, w * 0.026));
  const [cx, cy] = [w / 2, h / 2];
  const [hx, hy] = [cx - lip, cy - lip];
  // a quarter of the outline: down the side, round the corner, along the bottom
  const flat: [number, number][] = [];
  for (let i = 0; i <= 12; i++) flat.push([hx, ((hy - round) * i) / 12]);
  for (let i = 1; i < 14; i++) {
    const a = (i * Math.PI) / 28;
    flat.push([hx - round + round * Math.cos(a), hy - round + round * Math.sin(a)]);
  }
  for (let i = 12; i >= 0; i--) flat.push([((hx - round) * i) / 12, hy]);
  // each point goes in as much as the glass bows there
  const quarter = flat.map(([qx, qy]) => {
    let [x, y] = [qx, qy];
    for (let i = 0; i < 4; i++) [x, y] = [qx - bow * (y / cy) ** 2, qy - bow * (x / cx) ** 2];
    return [x, y];
  });
  const back = [...quarter].reverse();
  const all = [...quarter, ...back.map(([x, y]) => [-x, y]), ...quarter.map(([x, y]) => [-x, -y]), ...back.map(([x, y]) => [x, -y])];
  const d = `M-2-2H${w + 2}V${top + h + 2}H-2ZM${all.map(([x, y]) => `${(cx + x).toFixed(1)} ${(top + cy + y).toFixed(1)}`).join('L')}Z`;
  return { lip, bow, round, d };
}
