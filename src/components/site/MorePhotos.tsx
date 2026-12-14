'use client';

import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import type { Img } from '@/lib/content-types';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';
import { IconArrow } from '../icons';

export type MoreHref = { pathname: '/work/[slug]'; params: { slug: string } } | { pathname: '/services/[coverage]'; params: { coverage: string } };

export interface MorePhoto {
  img: Img;
  alt: string;
  href?: MoreHref;
}

const FIRST = 9;
const STEP = 12;

/**
 * Every other photo on the site in justified rows: each keeps its own shape,
 * and rows fill the width. A few at first, more on each "See more".
 */
export function MorePhotos({ photos, more, label }: { photos: MorePhoto[]; more: string; label: string }) {
  const [shown, setShown] = useState(FIRST);
  if (!photos.length) return null;
  const list = photos.slice(0, shown);
  return (
    <>
      <ul className="archive" aria-label={label}>
        {list.map((p, i) => {
          const r = p.img.w > 0 && p.img.h > 0 ? p.img.w / p.img.h : 1.5;
          const frame = (
            <Develop className="frame">
              <SiteImage img={p.img} alt={p.alt} sizes={`(max-width: 860px) ${r >= 1 ? 100 : 60}vw, ${Math.round(r * 22)}vw`} quality={78} />
            </Develop>
          );
          return (
            <li key={p.img.src + i} style={{ '--r': r } as React.CSSProperties}>
              {p.href ? <Link href={p.href}>{frame}</Link> : frame}
            </li>
          );
        })}
      </ul>
      {shown < photos.length && (
        <div className="seeall">
          <button type="button" className="pill" onClick={() => setShown((n) => n + STEP)}>
            {more}
            <IconArrow />
          </button>
        </div>
      )}
    </>
  );
}
