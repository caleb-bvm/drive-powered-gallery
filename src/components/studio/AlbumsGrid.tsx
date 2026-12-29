'use client';

import { useState } from 'react';
import Link from 'next/link';
import { albumState, fmt, stateLabel, type AlbumState } from '@/lib/studio-format';
import { IconCopy } from '@/components/icons';
import { Chips, Find, matches } from './Find';
import { useToast } from './Toast';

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
const LAMP: Record<AlbumState, string> = { live: ' on', exp: ' half', processing: ' half', error: ' half', closed: '' };

export function AlbumsGrid({ albums }: { albums: AlbumCard[] }) {
  const [toast, Toast] = useToast();
  const [f, setF] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const st = (a: AlbumCard): AlbumState => albumState(a);
  const isIn = (a: AlbumCard, k: Filter) => k === 'all' || st(a) === k || (k === 'processing' && st(a) === 'error');
  const open = albums.filter((a) => isIn(a, 'live') || isIn(a, 'exp'));
  const unlocks = open.reduce((s, a) => s + a.unlocks, 0);
  const list = albums.filter((a) => isIn(a, f) && matches(q, a.name, a.category, a.code, a.eventDate, fmt(a.eventDate)));

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`Code ${text} copied`),
      () => toast('Select and copy it manually'),
    );

  return (
    <>
      {albums.length > 0 && (
        <div className="bar">
          <Find value={q} onChange={setQ} label="Name, code, date" />
          <Chips label="Show" options={FILTERS.map(([id, name]) => ({ id, name, n: albums.filter((a) => isIn(a, id)).length }))} value={f} onChange={setF} />
          <span className="small">
            {open.length} open {open.length === 1 ? 'gallery' : 'galleries'}, unlocked {unlocks} {unlocks === 1 ? 'time' : 'times'}
          </span>
        </div>
      )}
      <div className="prints">
        {list.map((a) => {
          const s = st(a);
          return (
            <article key={a.id} className="print">
              <div className={`cv${s === 'closed' ? ' closed' : ''}`}>
                {a.cover && <img src={a.cover} alt="" style={{ objectPosition: a.coverAt }} />}
                <span className={`badge lamp${LAMP[s]}`}>{s === 'processing' ? `Processing ${a.processed}/${a.photoCount}` : stateLabel(a)}</span>
              </div>
              <div className="bd">
                <h3>
                  <Link href={`/studio/albums/${a.id}`}>{a.name}</Link>
                </h3>
                <div className="meta">
                  {a.category}
                  {a.eventDate ? `, ${fmt(a.eventDate)}` : ''}. {a.photoCount} photos
                </div>
                <div className="bot">
                  <span>
                    {s === 'closed' ? (
                      `Closed ${fmt(a.expiresAt)}`
                    ) : s === 'processing' ? (
                      'Making previews from Drive'
                    ) : s === 'error' ? (
                      'Some photos failed. Open to retry'
                    ) : (
                      <>
                        Until {fmt(a.expiresAt)}
                        <br />
                        {a.unlocks} unlocks, {a.downloads} downloads
                      </>
                    )}
                  </span>
                  <button type="button" className="codebtn" aria-label={`Copy code ${a.code}`} title="Copy code" onClick={() => copy(a.code)}>
                    <span className="code">{a.code}</span>
                    <IconCopy />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!list.length && <p className="none">{albums.length ? 'No albums match.' : 'No albums yet. Create the first one from a Drive folder.'}</p>}
      {Toast}
    </>
  );
}
