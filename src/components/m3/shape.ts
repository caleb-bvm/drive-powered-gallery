import { SHAPE_RADII, type ShapeId } from './shape-data';

export type { ShapeId };

/** The shape as CSS writes it in shapes.css: cookie9 is var(--shape-cookie9), puffyDiamond var(--shape-puffy-diamond). */
export const shapeVar = (id: ShapeId) => `var(--shape-${id.replace(/([A-Z])/g, '-$1').toLowerCase()})`;

interface At {
  /** Side of the shape, in px. */
  size: number;
  /** Its centre, in px from the corner of the box it cuts. */
  x: number;
  y: number;
  /** Degrees. */
  turn?: number;
}

/**
 * The same outline at any place and size of a box, in px, to cut a photo with it or to
 * open one from nothing. Two of these always have the same number of points, so they
 * can be animated into each other even when they are different shapes.
 */
export function shapeAt(id: ShapeId, { size, x, y, turn = 0 }: At): string {
  const r = SHAPE_RADII[id];
  return `polygon(${r
    .map((d, i) => {
      const a = ((i / r.length) * 360 - 90 + turn) * (Math.PI / 180);
      return `${(x + d * size * Math.cos(a)).toFixed(1)}px ${(y + d * size * Math.sin(a)).toFixed(1)}px`;
    })
    .join(',')})`;
}

/** The size a shape needs to cover a whole box from one of its points. */
export function coverSize(id: ShapeId, w: number, h: number, x = w / 2, y = h / 2): number {
  const far = Math.max(...[0, w].flatMap((cx) => [0, h].map((cy) => Math.hypot(cx - x, cy - y))));
  return (far / Math.min(...SHAPE_RADII[id])) * 1.02;
}
