'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Img } from '@/lib/content-types';
import type { GPhoto } from '@/lib/gallery-types';
import { isMediaSrc, mediaUrl } from '@/lib/site-images';
import { Develop } from './Develop';
import { SiteImage } from './SiteImage';
import { Viewer } from './Viewer';

const VIEWER_STATE = 'mgSeries';
const isPortrait = (img: Img) => (img.w && img.h ? img.h > img.w : false);

/**
 * A series, editorial and uncropped: landscapes run wide, portraits that
 * follow one another sit in pairs. Any photo opens full screen.
 */
export function SeriesPhotos({ photos, title, label }: { photos: Img[]; title: string; label: string }) {
  const [open, setOpen] = useState<number | null>(null);

  /* rows: a lone landscape, or up to two portraits side by side */
  const rows = useMemo(() => {
    const out: number[][] = [];
    photos.forEach((img, i) => {
      const last = out[out.length - 1];
      if (isPortrait(img) && last && last.length === 1 && isPortrait(photos[last[0]])) last.push(i);
      else out.push([i]);
    });
    return out;
  }, [photos]);

  const viewerPhotos: GPhoto[] = useMemo(
    () =>
      photos.map((img, i) => ({
        id: String(i),
        name: `${title} ${i + 1}`,
        chapterId: null,
        w: img.w || 3,
        h: img.h || 2,
        size: 0,
        takenAt: null,
        sm: isMediaSrc(img.src) ? mediaUrl(img.src, 960) : img.src,
        lg: isMediaSrc(img.src) ? mediaUrl(img.src, 2560) : img.src,
      })),
    [photos, title],
  );

  // Opening adds a history entry, so the phone's Back button closes the viewer
  const show = (i: number) => {
    try {
      if (!window.history.state?.[VIEWER_STATE]) window.history.pushState({ ...window.history.state, [VIEWER_STATE]: true }, '');
    } catch {}
    setOpen(i);
  };
  const close = useCallback(() => {
    if (window.history.state?.[VIEWER_STATE]) window.history.back();
    else setOpen(null);
  }, []);
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.[VIEWER_STATE]) setOpen(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return (
    <>
      <div className="sgrid">
        {rows.map((row) => (
          <div key={row[0]} className={`srow${row.length > 1 ? ' pair' : isPortrait(photos[row[0]]) ? ' tall' : ''}`}>
            {row.map((i) => {
              const img = photos[i];
              return (
                <button key={img.src + i} className="sph" onClick={() => show(i)} aria-label={`${label} ${i + 1}`}>
                  <Develop className="frame">
                    <span className="ratio" style={{ aspectRatio: `${img.w || 3} / ${img.h || 2}` }}>
                      <SiteImage
                        img={img}
                        alt=""
                        sizes={row.length > 1 ? '(max-width: 600px) 100vw, 45vw' : isPortrait(img) ? '(max-width: 600px) 100vw, 60vw' : '(max-width: 860px) 100vw, 88vw'}
                        quality={82}
                        style={{ objectFit: 'cover' }}
                      />
                    </span>
                  </Develop>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {/* on <body>, above the page's own layers */}
      {open !== null &&
        viewerPhotos[open] &&
        createPortal(<Viewer photos={viewerPhotos} index={open} onIndex={setOpen} onClose={close} caption={() => title} label={title} />, document.body)}
    </>
  );
}
