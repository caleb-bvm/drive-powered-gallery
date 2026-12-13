/*
 * Fixed photos of the public pages, kept in /public/photos. To change one,
 * replace the file and its size here. Until Caleb sends a photo, its slot
 * shows a sample.
 */
import type { Img } from '@/lib/content-types';
import type { CoverageId } from '@/lib/coverage';

const img = (src: string, w: number, h: number, focus?: Img['focus']): Img => ({
  src,
  w,
  h,
  focus,
});
const sample = (name: string, w: number, h: number) => img(`/sample/${name}`, w, h);

export interface CoveragePhotos {
  /** 3:2, across the top of the coverage page. */
  wide: Img;
  /** 4:5, its entry on /servicios. */
  card: Img;
  /** A short gallery on the coverage page, any orientation. */
  more: Img[];
}

export const COVERAGE_PHOTOS: Record<CoverageId, CoveragePhotos> = {
  bodas: {
    wide: sample('hero1.jpg', 1500, 1000),
    card: sample('w1.jpg', 666, 866),
    more: [sample('w4.jpg', 1000, 666), sample('w3.jpg', 666, 866), sample('w2.jpg', 1000, 666)],
  },
  xv: {
    wide: sample('hero2.jpg', 1500, 1000),
    card: sample('w3.jpg', 666, 866),
    more: [sample('w2.jpg', 1000, 666), sample('w5.jpg', 666, 866), sample('w4.jpg', 1000, 666)],
  },
  eventos: {
    wide: sample('hero3.jpg', 1500, 1000),
    card: sample('w5.jpg', 666, 866),
    more: [sample('w4.jpg', 1000, 666), sample('w1.jpg', 666, 866), sample('w2.jpg', 1000, 666)],
  },
};

/** 4:5, the About page. Null until Caleb sends it: the page then sets the text alone. */
export const PORTRAIT: Img | null = null;
