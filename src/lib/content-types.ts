import type { CoverageId } from '@/lib/coverage';
import type { SiteUi } from '@/lib/interface';

/** Editable main-page content. Spanish is required; empty English falls back to Spanish. */

/** Point of interest in percent (0 to 100 from the left and top), kept in frame when the photo is cropped. */
export interface Focus {
  x: number;
  y: number;
}

export interface Img {
  src: string;
  w: number;
  h: number;
  /** Tiny blurred preview (data URL) shown while the photo loads. */
  blur?: string;
  focus?: Focus;
}

export interface Bi {
  es: string;
  en: string;
}

/** One piece of the selected work. With a slug and series photos it opens its own page (/portfolio/slug). */
export interface Piece {
  /** The cover, which is also the first photo of its series. */
  img: Img;
  title: Bi;
  meta: Bi;
  slug?: string;
  /** One line under the title on the series page. */
  intro?: Bi;
  /** The rest of the series, after the cover. Read them all with `piecePhotos`. */
  photos?: Img[];
}

/** A photo of the portfolio wall. See `portfolio.ts`. */
export interface WallPhoto {
  img: Img;
  caption: Bi;
  /** Second line: type and year, or nothing. */
  meta?: Bi;
  /** It comes from another part of the site, which gives it its words and framing while it is there. */
  linked?: boolean;
  /** Kept in its place, and not shown. */
  off?: boolean;
}

/** The portfolio wall (/portfolio). */
export interface PortfolioContent {
  /** Line under the title on the opening photo. */
  intro: Bi;
  /** The photos chosen for it, in order, each once. The first one shown opens the page. */
  wall: WallPhoto[];
}

export interface ServicesOff {
  /** No price anywhere on the site. Quotes keep theirs. */
  prices?: boolean;
  /** Services whose page opens without its cover photo. */
  cover?: CoverageId[];
  /** Services without any photo. */
  photos?: CoverageId[];
}

export interface SiteContent {
  hero: { title: Bi; line: Bi; slides: { img: Img; caption: Bi }[] };
  work: { intro: Bi; pieces: Piece[] };
  portfolio: PortfolioContent;
  /** Photos of each services page. The first one opens it; without any, the page is set in type alone. */
  services: Record<CoverageId, Img[]>;
  /** What the services pages leave out. Nothing chosen is lost: it comes back when it is turned on again. */
  servicesOff?: ServicesOff;
  about: { title: Bi; p1: Bi; p2: Bi; portrait: Img | null };
  /** The public site without its Christmas effects. They are on until this says so. */
  xmasOff?: boolean;
  /** No static between pages. There is until this says so. */
  staticOff?: boolean;
  /** The home page opens the visit without turning on like a television. It does until this says so. */
  powerOff?: boolean;
  /** Which of the two interfaces the site has, and the colours of the second one. Nothing here: the original. */
  ui?: SiteUi;
  contact: { heading: Bi; email: string; phone: string; instagram: string; location: string };
}

/** URL-safe name from a title: "Amanecer sobre Atitlán" becomes "amanecer-sobre-atitlan". */
export const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

/** A piece gets its own page only when it has a slug and at least one series photo. */
export const hasSeries = (p: Piece): p is Piece & { slug: string; photos: Img[] } => !!p.slug && !!p.photos?.length;

/** Every photo of a piece, each once, the cover first. */
export const piecePhotos = (p: Piece): Img[] => [p.img, ...(p.photos ?? []).filter((x) => x.src !== p.img.src)];

/** Gives a piece its photos in order: the first one becomes the cover. */
export function setPiecePhotos(p: Piece, [cover, ...rest]: Img[]) {
  if (!cover) return;
  p.img = cover;
  p.photos = rest;
}

/** The photos a services page shows: the cover that opens it and the ones below its packages. */
export function servicePhotos(c: SiteContent, id: CoverageId): { cover?: Img; more: Img[] } {
  if (c.servicesOff?.photos?.includes(id)) return { more: [] };
  const [cover, ...more] = c.services[id];
  return c.servicesOff?.cover?.includes(id) ? { more } : { cover, more };
}

/**
 * The photo of each service on their list. It only has photos when every service has one,
 * so they stay alike; the ones turned off don't count, and go on a black card.
 */
export function doorPhotos(c: SiteContent, ids: CoverageId[]): Partial<Record<CoverageId, Img>> {
  const on = ids.filter((id) => !c.servicesOff?.photos?.includes(id));
  return on.every((id) => c.services[id].length) ? Object.fromEntries(on.map((id) => [id, c.services[id][0]])) : {};
}

export const pick = (b: Bi | undefined, locale: string) => (locale === 'en' && b?.en?.trim() ? b.en : (b?.es ?? ''));

const s = (src: string, w: number, h: number): Img => ({ src: `/sample/${src}`, w, h });

export const DEFAULT_CONTENT: SiteContent = {
  hero: {
    title: { es: 'La luz, esperando ser encontrada.', en: 'Light, waiting to be found.' },
    line: {
      es: 'Retratos, bodas y paisajes desde El Salvador y hacia donde la luz nos lleve.',
      en: 'Portraits, weddings and landscapes from El Salvador and wherever the light goes next.',
    },
    slides: [
      { img: s('hero1.jpg', 1500, 1000), caption: { es: 'Volcán de Agua al atardecer, 2026', en: 'Volcán de Agua at dusk, 2026' } },
      { img: s('hero2.jpg', 1500, 1000), caption: { es: 'Monterrico, última luz, 2025', en: 'Monterrico, last light, 2025' } },
      { img: s('hero3.jpg', 1500, 1000), caption: { es: 'Niebla sobre Cobán, 2025', en: 'Fog above Cobán, 2025' } },
    ],
  },
  work: {
    intro: {
      es: 'Cinco series recientes, de retratos a paisajes.',
      en: 'Five recent series, from portraits to landscapes.',
    },
    pieces: [
      { img: s('w4.jpg', 1000, 666), title: { es: 'Amanecer sobre Atitlán', en: 'Morning over Atitlán' }, meta: { es: 'Paisaje, 2026', en: 'Landscape, 2026' } },
      { img: s('w1.jpg', 666, 866), title: { es: 'Lucía, a contraluz', en: 'Lucía, backlit' }, meta: { es: 'Retrato, 2026', en: 'Portrait, 2026' } },
      { img: s('w3.jpg', 666, 866), title: { es: 'Noches de Semana Santa', en: 'Semana Santa nights' }, meta: { es: 'Documental', en: 'Documentary' } },
      { img: s('w2.jpg', 1000, 666), title: { es: 'Arcos de Antigua', en: 'Arcos de Antigua' }, meta: { es: 'Arquitectura, 2025', en: 'Architecture, 2025' } },
      { img: s('w5.jpg', 666, 866), title: { es: 'Bosque nuboso', en: 'Cloud forest' }, meta: { es: 'Paisaje, 2025', en: 'Landscape, 2025' } },
    ],
  },
  portfolio: {
    intro: {
      es: 'Cinco series recientes, de retratos a paisajes.',
      en: 'Five recent series, from portraits to landscapes.',
    },
    wall: [],
  },
  services: { bodas: [], xv: [], eventos: [], retratos: [] },
  about: {
    title: { es: 'Las fotografías siempre han sido magia para mí.', en: 'Photographs have always been magic to me.' },
    p1: {
      es: 'Soy Caleb. Estudio ingeniería en la Universidad Don Bosco y tengo una cámara en las manos desde los tres años. De niño le tomaba fotos a todo lo que podía, y lo sigo haciendo.',
      en: "I'm Caleb. I study engineering at Universidad Don Bosco, and I've had a camera in my hands since I was three. Back then I photographed everything I could, and I still do.",
    },
    p2: {
      es: 'Trabajo de forma eficiente y entrego rápido, sin sacrificar nunca la calidad. Para mí, la calidad importa tanto como el trabajo mismo. No entrego nada a medias, y en cada sesión busco superar la anterior.',
      en: "I work efficiently and deliver fast, and I never trade quality for speed. To me, quality matters as much as the job itself. I don't hand over anything half done, and every shoot is a chance to beat the last one.",
    },
    portrait: null,
  },
  contact: {
    heading: { es: '¿Creamos algo juntos?', en: 'Shall we create something together?' },
    email: 'calebortiz288@gmail.com',
    phone: '+503 6828 5524',
    instagram: '@caleb.bvm',
    location: 'El Salvador',
  },
};
