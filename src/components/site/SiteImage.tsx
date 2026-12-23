'use client';

import Image, { type ImageProps } from 'next/image';
import type { Img } from '@/lib/content-types';
import { isMediaSrc, mediaLoader } from '@/lib/site-images';

/**
 * A Studio image filling its frame. Uploads are served from their pre-encoded
 * sizes (no resizing on request); the bundled samples go through next/image.
 * `fit="contain"` shows it whole inside a frame of another shape; elsewhere the
 * frame takes the photo's own ratio, so nothing is ever cropped.
 */
export function SiteImage({ img, fit = 'cover', style, ...rest }: Omit<ImageProps, 'src' | 'fill'> & { img: Img; fit?: 'cover' | 'contain' }) {
  const media = isMediaSrc(img.src);
  return (
    <Image
      {...rest}
      src={img.src}
      fill
      loader={media ? mediaLoader : undefined}
      placeholder={img.blur ? (img.blur as `data:image/${string}`) : 'empty'}
      style={{ objectFit: fit, ...style }}
    />
  );
}
