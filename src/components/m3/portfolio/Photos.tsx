'use client';

import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { Img } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { SiteImage } from '@/components/site/SiteImage';
import { Lens } from '../Lens';
import { Morph } from '../Page';
import { lensPhoto } from '../site/Work';
import { useEntry } from '../useEntry';
import { place, rhythm, TURNS } from './rhythm';

export interface Shot {
  img: Img;
  /** The name of its series or of what it is. */
  title: string;
  meta?: string;
}

/** How the first photo goes with its words: an upright one and one like those of a camera go beside them, a panorama under them. */
const layOf = (r: number) => (r < 1 ? 'tall' : r < 1.9 ? 'wide' : 'long');
const SIZES = { tall: '(max-width: 839px) 94vw, 46vw', wide: '(max-width: 1099px) 94vw, 62vw', long: '94vw' };

/**
 * Photos that open on the whole screen: the first one in the opening of the page
 * with its words, and the rest in rows, all of them whole. What goes between the two comes as `middle`.
 */
export function Photos({
  shots,
  label,
  className,
  words,
  middle,
  morph,
  named,
}: {
  shots: Shot[];
  /** What these photos are, for the viewer and for screen readers. */
  label: string;
  className: string;
  /** The words of the opening. */
  words: React.ReactNode;
  middle?: React.ReactNode;
  /** The first photo flies here from another page under this name. */
  morph?: string;
  /** Each photo has its own name, so it shows over it when it is pointed at. */
  named?: boolean;
}) {
  const t = useTranslations('gallery');
  const th = useTranslations('home');
  const { open, show, close, set } = useEntry<number>('m3Photos');
  const total = shots.length;
  const alts = useMemo(() => shots.map((s, i) => t('photoAltIn', { chapter: s.title, n: i + 1, total })), [shots, t, total]);
  const photos = useMemo(() => shots.map((s, i) => lensPhoto(s.img, alts[i], String(i))), [shots, alts]);
  const [lead, rest] = [shots[0], useMemo(() => shots.slice(1), [shots])];
  const spots = useMemo(() => {
    const ratios = rest.map((s) => ratioOf(s.img));
    return { phone: rhythm(ratios, TURNS.phone), medium: rhythm(ratios, TURNS.medium), wide: rhythm(ratios, TURNS.wide), ultra: rhythm(ratios, TURNS.ultra) };
  }, [rest]);
  const tileOf = useCallback((n: number) => document.querySelector<HTMLElement>(`[data-shot="${n}"]`), []);

  const first = lead && (
    <span className="cut" data-shot={0}>
      <SiteImage img={lead.img} alt="" sizes={SIZES[layOf(ratioOf(lead.img))]} quality={82} priority />
    </span>
  );

  return (
    <>
      <header className={className} data-lay={lead && layOf(ratioOf(lead.img))} style={lead && ({ '--r': ratioOf(lead.img) } as React.CSSProperties)}>
        <div className="words">{words}</div>
        {lead && (
          <div className="first">
            <button type="button" className="open" aria-label={`${alts[0]}. ${th('openPhoto')}`} onClick={() => show(0)}>
              {morph ? <Morph name={morph}>{first}</Morph> : first}
            </button>
          </div>
        )}
      </header>
      {middle}
      {rest.length > 0 && (
        <ul className="p-photos" aria-label={label}>
          {rest.map((s, k) => {
            const i = k + 1;
            const at = [spots.phone[k], spots.medium[k], spots.wide[k], spots.ultra[k]];
            return (
              <li key={s.img.src + i} className="rise" style={{ '--r': ratioOf(s.img), ...place('a', at[0]), ...place('b', at[1]), ...place('c', at[2]), ...place('d', at[3]) } as React.CSSProperties}>
                <button type="button" data-shot={i} aria-label={`${alts[i]}. ${th('openPhoto')}`} onClick={() => show(i)}>
                  <SiteImage img={s.img} alt="" sizes={`(max-width: 599px) ${Math.ceil(at[0].part * 96)}vw, (max-width: 1199px) ${Math.ceil(at[1].part * 92)}vw, (max-width: 1799px) ${Math.ceil(at[2].part * 92)}vw, ${Math.ceil(at[3].part * 90)}vw`} quality={80} />
                  {named && (
                    <span className="name" aria-hidden="true">
                      <b className="t-title-m em">{s.title}</b>
                      {s.meta && <span className="t-body-m">{s.meta}</span>}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open !== null && photos[open] && <Lens photos={photos} index={open} onIndex={set} onClose={close} label={label} caption={(n) => ({ title: shots[n].title, meta: shots[n].meta })} tileOf={tileOf} />}
    </>
  );
}
