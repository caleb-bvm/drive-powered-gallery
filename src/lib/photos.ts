/*
 * Fixed photos of the public pages, kept in /public/photos. To change one,
 * replace the file and its size here. A coverage Caleb has not shot yet has
 * no photos: its pages are set in type alone, never with stand-in work.
 */
import type { Img } from '@/lib/content-types';
import type { CoverageId } from '@/lib/coverage';

const img = (src: string, w: number, h: number, focus?: Img['focus']): Img => ({
  src,
  w,
  h,
  focus,
});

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
  // blank placeholders: the real photos must never be committed (public repository)
  eventos: {
    wide: img('/photos/eventos/cabecera.jpg', 2560, 1706),
    card: img('/photos/eventos/tarjeta.jpg', 1706, 2560),
    more: [
      img('/photos/eventos/1.jpg', 2560, 1706),
      img('/photos/eventos/2.jpg', 1706, 2560),
      img('/photos/eventos/3.jpg', 2560, 1706),
      img('/photos/eventos/4.jpg', 2560, 1706),
    ],
  },
};

/** 4:5, the About page. Null until Caleb sends it: the page then sets the text alone. */
export const PORTRAIT: Img | null = null;
