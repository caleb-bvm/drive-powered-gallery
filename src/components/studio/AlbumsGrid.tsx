'use client';

import { useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { albumState, fmt, stateLabel, type AlbumState } from '@/lib/studio-format';
import { SymContentCopy, SymPhotoLibrary } from '@/components/m3/icons';
import { FORWARD, Morph } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';
import { WavyLine } from '@/components/m3/Wavy';
import { Chips, Find, matches } from './Find';
import { State } from './form';
import { useFlow } from './motion';

export interface AlbumCard {
  id: string;
  name: string;
  eventType: string;
  /** Category name as shown in the Studio. */
  category: string;
  eventDate: string | null;
  status: string;
  expiresAt: string;
  photoCount: number;
  processed: number;
  code: string;
  unlocks: number;
  downloads: number;
  cover: string | null;
  /** CSS position of the part of it that shows. */
  coverAt?: string;
}

type Filter = 'all' | 'live' | 'exp' | 'processing' | 'closed';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['live', 'Live'],
  ['exp', 'Closing soon'],
  ['processing', 'Processing'],
  ['closed', 'Closed'],
];
const IS: Record<AlbumState, 'on' | 'warn' | 'bad' | 'off'> = { live: 'on', exp: 'warn', processing: 'warn', error: 'bad', closed: 'off' };

export function AlbumsGrid({ albums }: { albums: AlbumCard[] }) {
  const toast = useSnack();
  const [f, setF] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const st = (a: AlbumCard): AlbumState => albumState(a);
  const isIn = (a: AlbumCard, k: Filter) => k === 'all' || st(a) === k || (k === 'processing' && st(a) === 'error');
  const open = albums.filter((a) => isIn(a, 'live') || isIn(a, 'exp'));
  const unlocks = open.reduce((s, a) => s + a.unlocks, 0);
  const list = albums.filter((a) => isIn(a, f) && matches(q, a.name, a.category, a.code, a.eventDate, fmt(a.eventDate)));

  const grid = useRef<HTMLDivElement>(null);
  useFlow(grid, list.map((a) => a.id).join());

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`Code ${text} copied`),
      () => toast('Select and copy it manually'),
    );

  return (
    <>
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Albums</h1>
          {albums.length > 0 && (
            <p className="t-body-l">
              {open.length} open {open.length === 1 ? 'gallery' : 'galleries'}, unlocked {unlocks} {unlocks === 1 ? 'time' : 'times'}
            </p>
          )}
        </div>
      </header>
      {albums.length > 0 && (
        <div className="s-bar">
          <Find value={q} onChange={setQ} label="Name, code, date" />
          <Chips label="Show" options={FILTERS.map(([id, name]) => ({ id, name, n: albums.filter((a) => isIn(a, id)).length }))} value={f} onChange={setF} />
        </div>
      )}
      <div ref={grid} className="al-grid" style={{ '--n': albums.length } as CSSProperties}>
        {list.map((a) => {
          const s = st(a);
          return (
            <article key={a.id} className={`al-card m-state${s === 'closed' ? ' closed' : ''}`}>
              <div className="al-cover">
                {a.cover ? (
                  <Morph name={`album-${a.id}`}>
                    <img src={a.cover} alt="" loading="lazy" style={{ objectPosition: a.coverAt }} />
                  </Morph>
                ) : (
                  <SymPhotoLibrary />
                )}
              </div>
              <State is={IS[s]}>{s === 'processing' ? `Processing ${a.processed}/${a.photoCount}` : stateLabel(a)}</State>
              <div className="al-words">
                <h2 className="t-title-m em">
                  <Link href={`/studio/albums/${a.id}`} transitionTypes={FORWARD}>{a.name}</Link>
                </h2>
                <p className="t-body-m muted">{[a.category, a.eventDate && fmt(a.eventDate), `${a.photoCount} photos`].filter(Boolean).join(', ')}</p>
                {s === 'processing' && <WavyLine value={a.photoCount ? a.processed / a.photoCount : 0} label="Making previews from Drive" />}
                <div className="al-foot">
                  <p className="t-body-s muted">
                    {s === 'closed' ? (
                      `Closed ${fmt(a.expiresAt)}`
                    ) : s === 'processing' ? (
                      'Making previews from Drive'
                    ) : s === 'error' ? (
                      'Some photos failed. Open to retry'
                    ) : (
                      <>
                        Until {fmt(a.expiresAt)}
                        <span>
                          {a.unlocks} unlocks, {a.downloads} downloads
                        </span>
                      </>
                    )}
                  </p>
                  <button type="button" className="m-btn tonal xs m-state s-code" aria-label={`Copy code ${a.code}`} title="Copy code" onClick={() => copy(a.code)}>
                    {a.code}
                    <SymContentCopy />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!list.length && (
        <div className="s-none">
          <span className="m-shape" aria-hidden="true">
            <SymPhotoLibrary />
          </span>
          <p className="t-body-l">{albums.length ? 'No albums match.' : 'No albums yet. Create the first one from a Drive folder.'}</p>
          {albums.length ? (
            <button type="button" className="m-btn tonal m-state" onClick={() => (setQ(''), setF('all'))}>
              Show all
            </button>
          ) : (
            <Link className="m-btn m-state" href="/studio/new" transitionTypes={FORWARD}>
              New album
            </Link>
          )}
        </div>
      )}
    </>
  );
}
