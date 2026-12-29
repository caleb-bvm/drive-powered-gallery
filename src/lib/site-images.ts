/*
 * Responsive sizes for images uploaded in the Studio (hero, selected work,
 * portrait). Each upload is encoded once, at these widths, in AVIF and WebP,
 * so pages never resize photos on the fly.
 */
import type { ImageLoader } from 'next/image';
import type { Focus, Img } from '@/lib/content-types';

export const SITE_WIDTHS = [640, 960, 1280, 1920, 2560, 3200] as const;

export const isMediaSrc = (src: string) => src.startsWith('/api/media/');

/** Smallest stored width that covers the requested one. */
export const pickWidth = (want: number) => SITE_WIDTHS.find((w) => w >= want) ?? SITE_WIDTHS[SITE_WIDTHS.length - 1];

export const mediaUrl = (src: string, width: number) => src.replace(/\/(lg|sm|\d+)$/, `/${pickWidth(width)}`);

/** next/image loader for Studio uploads: points each srcset entry at a pre-encoded width. */
export const mediaLoader: ImageLoader = ({ src, width }) => mediaUrl(src, width);

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** A focus point that came from outside, or null when it isn't one. */
export function cleanFocus(f: unknown): Focus | null {
  const { x, y } = (f ?? {}) as Partial<Focus>;
  return Number.isFinite(x) && Number.isFinite(y) ? { x: clamp(x!), y: clamp(y!) } : null;
}

/**
 * CSS position that keeps a photo's subject in a frame of any shape. Without a
 * focus point, upright photos lean to the top, where heads usually are.
 */
export const focusPosition = (img: Pick<Img, 'w' | 'h' | 'focus'>) =>
  img.focus ? `${clamp(img.focus.x)}% ${clamp(img.focus.y)}%` : img.h > img.w ? '50% 30%' : '50% 50%';
