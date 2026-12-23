/*
 * Responsive sizes for images uploaded in the Studio (hero, selected work,
 * portrait). Each upload is encoded once, at these widths, in AVIF and WebP,
 * so pages never resize photos on the fly.
 */
import type { ImageLoader } from 'next/image';

export const SITE_WIDTHS = [640, 960, 1280, 1920, 2560, 3200] as const;

export const isMediaSrc = (src: string) => src.startsWith('/api/media/');

/** Smallest stored width that covers the requested one. */
export const pickWidth = (want: number) => SITE_WIDTHS.find((w) => w >= want) ?? SITE_WIDTHS[SITE_WIDTHS.length - 1];

export const mediaUrl = (src: string, width: number) => src.replace(/\/(lg|sm|\d+)$/, `/${pickWidth(width)}`);

/** next/image loader for Studio uploads: points each srcset entry at a pre-encoded width. */
export const mediaLoader: ImageLoader = ({ src, width }) => mediaUrl(src, width);
