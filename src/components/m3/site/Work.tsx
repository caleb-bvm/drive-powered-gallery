'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { Img } from '@/lib/content-types';
import { isMediaSrc, mediaUrl } from '@/lib/site-images';
import { ratioOf } from '@/lib/photo-rows';
import { SiteImage } from '@/components/site/SiteImage';
import { Carousel } from '../Carousel';
import { Lens, type LensPhoto } from '../Lens';
import { FORWARD, Morph } from '../Page';
import { coverName } from '../portfolio/series';
import { useEntry } from '../useEntry';

/** A photo of the site as the viewer wants it. */
export const lensPhoto = (img: Img, alt: string, id = img.src): LensPhoto => ({
  id,
  w: img.w || 3,
  h: img.h || 2,
  sm: isMediaSrc(img.src) ? mediaUrl(img.src, 960) : img.src,
  lg: isMediaSrc(img.src) ? mediaUrl(img.src, 2560) : img.src,
  alt,
});

export interface WorkItem {
  img: Img;
  title: string;
  meta: string;
  /** Its own page, when it has a series. */
  slug?: string;
}

/** Selected work: a carousel with every photo in its own shape. A series opens its page; a single photo, the whole screen. */
export function Work({ items, label }: { items: WorkItem[]; label: string }) {
  const t = useTranslations('home');
  const { open, show, close, set } = useEntry<number>('m3Lens');
  const single = useMemo(() => items.map((w, i) => ({ ...w, i })).filter((w) => !w.slug), [items]);
  const ratios = useMemo(() => items.map((w) => ratioOf(w.img)), [items]);
  // of the width of the page: what one of ratio 1 takes, at least
  const part = Math.max(34, 92 / ratios.reduce((a, r) => a + r, 0));
  const photos = useMemo(() => single.map((w) => lensPhoto(w.img, w.title)), [single]);
  return (
    <>
      <Carousel label={label} ratios={ratios}>
        {items.map((w, i) => {
          const photo = (
            <span className="ph">
              <SiteImage img={w.img} alt={w.title} sizes={`(max-width: 599px) ${Math.round(Math.min(92, 100 * ratios[i]))}vw, (max-width: 1239px) ${Math.round(Math.min(92, 50 * ratios[i]))}vw, ${Math.round(Math.min(92, part * ratios[i]))}vw`} quality={80} />
            </span>
          );
          const inner = (
            <>
              {/* it becomes the cover of its series */}
              {w.slug ? <Morph name={coverName(w.slug)}>{photo}</Morph> : photo}
              <span className="big h-label">
                <b className="t-title-l em">{w.title}</b>
                <span className="t-body-m">{w.meta}</span>
                {w.slug && <span className="m-btn tonal xs">{t('seeSeries')}</span>}
              </span>
            </>
          );
          return w.slug ? (
            <Link key={i} className="h-piece" href={{ pathname: '/portfolio/[slug]', params: { slug: w.slug } }} transitionTypes={FORWARD} draggable={false}>
              {inner}
            </Link>
          ) : (
            <button key={i} type="button" className="h-piece" data-single={i} aria-label={`${w.title}. ${t('openPhoto')}`} onClick={() => show(single.findIndex((x) => x.i === i))}>
              {inner}
            </button>
          );
        })}
      </Carousel>
      {open !== null && (
        <Lens photos={photos} index={open} onIndex={set} onClose={close} label={label} caption={(n) => ({ title: single[n].title, meta: single[n].meta })} tileOf={(n) => document.querySelector(`[data-single="${single[n].i}"]`)} />
      )}
    </>
  );
}

