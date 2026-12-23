import type { CSSProperties, ReactNode } from 'react';
import type { Img } from '@/lib/content-types';
import { photoRows, ratioOf } from '@/lib/photo-rows';

/** Lengths the CSS works with: a photo's ratio, and the ratios of its row together. */
export const ratioVar = (img: Pick<Img, 'w' | 'h'>) => ({ '--r': ratioOf(img) }) as CSSProperties;

/**
 * Photos in rows, each at its own proportions. The caller draws each photo
 * (one element, with a .frame inside) and gets the `sizes` that fit its place.
 */
export function PhotoRows({ photos, children }: { photos: Img[]; children: (img: Img, i: number, sizes: string) => ReactNode }) {
  return (
    <div className="rows">
      {photoRows(photos.map(ratioOf)).map((row) => (
        <div key={row.items[0]} className="prow" style={{ '--sum': row.sum } as CSSProperties}>
          {row.items.map((i) => children(photos[i], i, `(max-width: 600px) 100vw, ${Math.ceil((90 * ratioOf(photos[i])) / row.sum)}vw`))}
        </div>
      ))}
    </div>
  );
}
