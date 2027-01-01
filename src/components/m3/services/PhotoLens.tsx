'use client';

import { createContext, useContext, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { Img } from '@/lib/content-types';
import { Lens } from '../Lens';
import { lensPhoto } from '../site/Work';
import { useEntry } from '../useEntry';

const Show = createContext<(n: number) => void>(() => {});

/** The photos of one service share one viewer, wherever on the page each of them is: wrap the page in this and each photo in <PhotoTile>. */
export function PhotoLens({ photos, label, children }: { photos: { img: Img; alt: string }[]; label: string; children: React.ReactNode }) {
  const { open, show, close, set } = useEntry<number>('m3Lens');
  const list = useMemo(() => photos.map((p) => lensPhoto(p.img, p.alt)), [photos]);
  return (
    <Show.Provider value={show}>
      {children}
      {open !== null && list[open] && <Lens photos={list} index={open} onIndex={set} onClose={close} label={label} caption={() => ({ title: label })} tileOf={(n) => document.querySelector(`[data-photo="${n}"]`)} />}
    </Show.Provider>
  );
}

export function PhotoTile({ n, alt, className, style, children }: { n: number; alt: string; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const t = useTranslations('home');
  const show = useContext(Show);
  return (
    <button type="button" className={className} style={style} data-photo={n} aria-label={`${alt}. ${t('openPhoto')}`} onClick={() => show(n)}>
      {children}
    </button>
  );
}
