'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Img } from '@/lib/content-types';
import type { GPhoto } from '@/lib/gallery-types';
import { isMediaSrc, mediaUrl } from '@/lib/site-images';
import { Develop } from './Develop';
import { PhotoRows, ratioVar } from './PhotoRows';
import { SiteImage } from './SiteImage';
import { Viewer } from './Viewer';

const VIEWER_STATE = 'mgSeries';

/**
 * A series: every photo whole, in rows that share a height. Any photo opens full screen.
 */
export function SeriesPhotos({ photos, title, label }: { photos: Img[]; title: string; label: string }) {
  const [open, setOpen] = useState<number | null>(null);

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
      <PhotoRows photos={photos}>
        {(img, i, sizes) => (
          <button key={img.src + i} className="sph" style={ratioVar(img)} onClick={() => show(i)} aria-label={`${label} ${i + 1}`}>
            <Develop className="frame">
              <SiteImage img={img} alt="" sizes={sizes} quality={82} />
            </Develop>
          </button>
        )}
      </PhotoRows>
      {/* on <body>, above the page's own layers */}
      {open !== null &&
        viewerPhotos[open] &&
        createPortal(<Viewer photos={viewerPhotos} index={open} onIndex={setOpen} onClose={close} caption={() => ({ title })} label={title} />, document.body)}
    </>
  );
}
