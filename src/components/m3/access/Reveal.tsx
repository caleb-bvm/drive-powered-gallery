'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { SymArrowForward, SymPhotoAlbum } from '../icons';
import { Load } from '../Load';
import { coverSize, shapeAt } from '../shape';
import { calm } from '../spring';
import type { Dress } from './dress';
import { FLASH_FLAG } from './flag';

export interface Opened extends Dress {
  id: string;
  name: string;
  place: string;
  date: string | null;
  count: number;
  cover: string | null;
  focus: string;
  /** What it opens out of, on the page below. */
  from: { x: number; y: number; size: number } | null;
}

/** The time of --spring-slow-spatial, and a little less: the gallery is asked for as the photo arrives. */
const THROUGH_MS = 480;

/**
 * The gallery opens: its colour floods the screen out of a shape, its photos come up
 * each in their own, and the way in is there from the first moment. Going in, the
 * cover grows until it is the whole screen. Escape or "Skip" go in at once.
 */
export function Reveal({ album }: { album: Opened }) {
  const t = useTranslations('access');
  const format = useFormatter();
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  const [going, setGoing] = useState<React.CSSProperties | null>(null);
  const [flood, setFlood] = useState<React.CSSProperties>({});

  useLayoutEffect(() => {
    const d = box.current;
    if (!d) return;
    const { from } = album;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (from) setFlood({ '--from': shapeAt('cookie9', { ...from, turn: -40 }), '--to': shapeAt('cookie9', { x: from.x, y: from.y, size: coverSize('cookie9', w, h, from.x, from.y), turn: 20 }) } as React.CSSProperties);
    if (!d.open) d.showModal();
    enter.current?.focus({ preventScroll: true });
  }, [album]);

  const push = () => router.push({ pathname: '/gallery/[id]', params: { id: album.id } });

  const goIn = (slowly: boolean) => {
    if (gone.current) return;
    gone.current = true;
    try {
      sessionStorage.setItem(FLASH_FLAG, slowly ? 'flash' : 'calm');
    } catch {}
    const b = cover.current?.getBoundingClientRect();
    if (!slowly || calm() || !b || !album.cover) return push();
    const at = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    setGoing({
      '--from': shapeAt('cookie9', { ...at, size: b.width }),
      '--to': shapeAt('cookie9', { ...at, size: coverSize('cookie9', window.innerWidth, window.innerHeight, at.x, at.y), turn: 60 }),
      transformOrigin: `${at.x}px ${at.y}px`,
    } as React.CSSProperties);
    setTimeout(push, THROUGH_MS);
  };

  const date = album.date && format.dateTime(new Date(album.date), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const sub = [album.place, date].filter(Boolean).join(', ');
  const roles = Object.fromEntries(Object.entries(album.roles).map(([k, v]) => [`--md-${k}`, v]));

  return (
    <dialog
      ref={box}
      className="k-reveal"
      style={{ ...roles, colorScheme: album.dark ? 'dark' : 'light' } as React.CSSProperties}
      aria-label={t('revealLabel')}
      onCancel={(e) => {
        e.preventDefault();
        goIn(false);
      }}
    >
      <div className="flood" style={flood}>
        <button type="button" className="m-btn tonal m-state skip" onClick={() => goIn(false)}>
          {t('skip')}
        </button>
        <div className="pics" aria-hidden="true">
          <div>
            <div className="pic main" ref={cover} style={{ '--i': 1 } as React.CSSProperties}>
              {/* signed previews of the gallery, already the size they are shown */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {album.cover ? <img src={album.cover} alt="" style={{ objectPosition: album.focus }} /> : <SymPhotoAlbum fill />}
            </div>
            {album.photos.map((p, i) => (
              <div key={p.src} className="pic" style={{ '--i': i + 2 } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt="" style={{ objectPosition: p.focus }} />
              </div>
            ))}
          </div>
        </div>
        <div className="text">
          <h2 className="t-hero" data-long={album.name.length > 24 || undefined}>{album.name}</h2>
          <p className="t-lede muted">
            {sub}
            {sub && <br />}
            {t('revealSub', { count: album.count })}
          </p>
          <button ref={enter} type="button" className="m-btn l m-state" onClick={() => goIn(true)}>
            {t('enter')}
            <SymArrowForward />
          </button>
        </div>
        {going && (
          <div className="through" style={going}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={album.cover!} alt="" style={{ objectPosition: album.focus, transformOrigin: going.transformOrigin }} />
            <Load on size={72} />
          </div>
        )}
      </div>
    </dialog>
  );
}
