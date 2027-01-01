import { photoRows } from '@/lib/photo-rows';
import { spot, type Spot } from './rhythm';

/** The colour of each series, by its place in the list: the same on its card, on its page and where another leads to it. */
export const toneOf = (i: number) => (['tone-1', 'tone-2', 'tone-3', 'tone-4'] as const)[i % 4];

/** The name its cover flies under from one page to the other. */
export const coverName = (slug: string) => `series-${slug}`;

/** The cards in rows that fill the width, where all the covers of a row are as tall and each keeps its shape. `sum` is how wide a row is for its height. */
export function cardRows(ratios: number[], sum: number): Spot[] {
  return photoRows(ratios, sum).flatMap((row) => row.items.map((i, k) => spot(ratios[i], row.sum, k, row.items.length)));
}
