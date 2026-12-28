/*
 * Fixed photos of the public pages, kept in /public/photos. To change one,
 * replace the file and its size here. A coverage Caleb has not shot yet has
 * no photos: its pages are set in type alone, never with stand-in work.
 */
import type { Img } from '@/lib/content-types';
import type { CoverageId } from '@/lib/coverage';

export interface CoveragePhotos {
  /** 3:2, across the top of the coverage page. */
  wide?: Img;
  /** 4:5, its entry on /servicios (shown only when every coverage has one). */
  card?: Img;
  /** A short gallery on the coverage page, any orientation. */
  more: Img[];
}

export const COVERAGE_PHOTOS: Record<CoverageId, CoveragePhotos> = {
  bodas: { more: [] },
  xv: { more: [] },
  retratos: { more: [] },
  eventos: { more: [] },
};

/** 4:5, the About page. Null until Caleb sends it: the page then sets the text alone. */
export const PORTRAIT: Img | null = null;
