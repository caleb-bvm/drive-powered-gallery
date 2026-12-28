'use client';

import { useEffect, useRef, useState } from 'react';
import { browseFolder, searchFolders } from '@/app/studio/actions';
import { gb } from '@/lib/studio-format';
import { Sheet, useBig } from './photos';

type Listing = Extract<Awaited<ReturnType<typeof browseFolder>>, { ok: true }>['listing'];
type Hit = Extract<Awaited<ReturnType<typeof searchFolders>>, { ok: true }>['hits'][number];

const LAST = 'studio.driveFolder';
const folderSvg = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />
  </svg>
);
const chevron = (
  <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

function remember(id: string) {
  try {
    localStorage.setItem(LAST, id);
  } catch {}
}
function recall(): string | undefined {
  try {
    return localStorage.getItem(LAST) ?? undefined;
  } catch {
    return undefined;
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface DrivePhoto {
  id: string;
  name: string;
  ratio?: number;
}

export const driveThumb = (id: string) => `/api/studio/thumb?id=${encodeURIComponent(id)}`;
/** Up to here a whole folder can be chosen at once. */
const WHOLE = 40;

/**
 * Walks the photo library on Drive: breadcrumbs, subfolders and search. To
 * choose a folder it has a "Use this folder" button; to choose photos
 * (`photos`) it shows the ones of the folder that is open.
 */
export function FolderBrowser({ selected = null, onPick, photos }: { selected?: string | null; onPick?: (id: string, path: string[]) => void; photos?: { chosen: DrivePhoto[]; onToggle: (p: DrivePhoto) => void; onAll?: (all: DrivePhoto[]) => void; onUse?: (p: DrivePhoto) => void } }) {
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [big, sizeButton] = useBig();
  const seq = useRef(0);
  const searchSeq = useRef(0);

  const open = async (id?: string, fallback = false) => {
    const n = ++seq.current;
    setLoading(true);
    setError('');
    const r = await browseFolder(id);
    if (n !== seq.current) return;
    if (!r.ok) {
      // A remembered folder may have moved or been deleted: start at the top instead
      if (fallback && id) return open(undefined);
      setLoading(false);
      return setError(r.error);
    }
    setLoading(false);
    setListing(r.listing);
    remember(r.listing.folder.id);
  };

  useEffect(() => {
    open(recall(), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      searchSeq.current++;
      setHits(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const n = ++searchSeq.current;
      const r = await searchFolders(q);
      if (n !== searchSeq.current) return;
      setSearching(false);
      if (!r.ok) return setError(r.error);
      setHits(r.hits);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const goTo = (id: string) => {
    setQuery('');
    setHits(null);
    open(id);
  };

  const here = listing?.folder;
  const empty = listing && !listing.imageCount && !listing.folders.length;
  const pathNames = (listing?.path ?? []).map((f) => f.name);

  return (
    <div className="browser">
      <div className="ptools">
        <div className="find">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="M15 15l5 5" />
          </svg>
          <input type="search" placeholder="Search folders" aria-label="Search folders" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        </div>
        {!hits && !searching && (
          <nav className="crumbs" aria-label="Folder path">
            {listing?.path.map((p, i) =>
              i === listing.path.length - 1 ? (
                <span key={p.id} aria-current="location">
                  {p.name}
                </span>
              ) : (
                <span key={p.id}>
                  <button type="button" onClick={() => open(p.id)}>
                    {p.name}
                  </button>
                  <i aria-hidden="true">/</i>
                </span>
              ),
            )}
          </nav>
        )}
        {photos && sizeButton}
      </div>

      {error && <p className="err">{error}</p>}

      {hits || searching ? (
        <div className="folders" aria-live="polite">
          {searching && !hits && <Waiting />}
          {hits?.map((h) => (
            <button key={h.id} type="button" className="folder" aria-current={selected === h.id || undefined} onClick={() => goTo(h.id)}>
              {folderSvg}
              <span>
                <b>{h.name}</b>
                <small>{h.path.slice(1, -1).map((p) => p.name).join(' / ')}</small>
              </span>
              {chevron}
            </button>
          ))}
          {hits && !hits.length && !searching && <p className="small">No folder has that name.</p>}
        </div>
      ) : (
        <>
          <div className="folders" aria-busy={loading}>
            {!listing && loading && <Waiting />}
            {listing?.folders.map((f) => (
              <button key={f.id} type="button" className="folder" aria-current={selected === f.id || undefined} onClick={() => open(f.id)}>
                {folderSvg}
                <span>
                  <b>{f.name}</b>
                </span>
                {chevron}
              </button>
            ))}
          </div>
          {listing && empty && !loading && <p className="small">{listing.otherFiles ? 'Only files the site can’t show (RAW, HEIC or video). Export JPEGs into this folder to use it.' : 'This folder is empty.'}</p>}

          {listing && here && !empty && (
            <div className="here">
              <span className="small">
                {loading
                  ? 'Reading…'
                  : [
                      listing.imageCount ? plural(listing.imageCount, 'photo', 'photos') : '',
                      listing.folders.length ? plural(listing.folders.length, 'folder', 'folders') : '',
                      listing.imageBytes ? gb(listing.imageBytes) : '',
                      listing.otherFiles ? `${plural(listing.otherFiles, 'file', 'files')} skipped (RAW, HEIC, video)` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </span>
              {photos?.onAll && listing.images.length > 1 && listing.images.length <= WHOLE && (
                <button type="button" className="copy" disabled={loading || listing.images.every((p) => photos.chosen.some((c) => c.id === p.id))} onClick={() => photos.onAll!(listing.images)}>
                  Choose all {listing.images.length}
                </button>
              )}
              {onPick && listing.path.length > 1 && (
                <button type="button" className={selected === here.id ? 'pill' : 'pill solid'} disabled={loading || selected === here.id} onClick={() => onPick(here.id, pathNames)}>
                  {selected === here.id ? 'In use' : `Use “${here.name}”`}
                </button>
              )}
            </div>
          )}
          {photos && here && listing.images.length > 0 && !loading && (
            <Sheet
              key={here.id}
              photos={listing.images.map((p) => ({ ...p, thumb: driveThumb(p.id) }))}
              chosen={photos.chosen.map((p) => p.id)}
              numbered={!photos.onUse}
              big={big}
              onPick={(id) => photos.onToggle(listing.images.find((p) => p.id === id)!)}
              onUse={photos.onUse && ((id) => photos.onUse!(listing.images.find((p) => p.id === id)!))}
            />
          )}
        </>
      )}
    </div>
  );
}

/** The shape of the folders while Drive answers. */
const Waiting = () => (
  <>
    <span className="sr" role="status">
      Reading Drive…
    </span>
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className="folder ghost" aria-hidden="true" />
    ))}
  </>
);
