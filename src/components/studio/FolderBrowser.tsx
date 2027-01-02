'use client';

import { useEffect, useRef, useState } from 'react';
import { browseFolder, searchFolders } from '@/app/studio/actions';
import { SymCheck, SymChevronRight, SymFolder, SymFolderOpen, SymSelectAll } from '@/components/m3/icons';
import { gb } from '@/lib/studio-format';
import { Find } from './Find';
import { Wrong } from './form';
import { Sheet, useBig } from './photos';
import { tried } from './tried';

type Listing = Extract<Awaited<ReturnType<typeof browseFolder>>, { ok: true }>['listing'];
type Hit = Extract<Awaited<ReturnType<typeof searchFolders>>, { ok: true }>['hits'][number];

const LAST = 'studio.driveFolder';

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
 * Walks the photo library on Drive: the path, its subfolders and search. To
 * choose a folder it has a "Use" button beside the path; to choose photos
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
    const r = await browseFolder(id).catch(() => ({ ok: false as const, error: 'The folder could not be read. Check the connection and open it again.' }));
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
      const r = await tried(searchFolders(q), 'The search got no answer. Check the connection and try again.');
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
  const counts =
    listing &&
    [
      listing.imageCount ? plural(listing.imageCount, 'photo', 'photos') : '',
      listing.folders.length ? plural(listing.folders.length, 'folder', 'folders') : '',
      listing.imageBytes ? gb(listing.imageBytes) : '',
      listing.otherFiles ? `${plural(listing.otherFiles, 'file', 'files')} skipped (RAW, HEIC, video)` : '',
    ]
      .filter(Boolean)
      .join(', ');

  return (
    // Enter in the search must not send the form it may be in
    <div className="ch-browser" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && e.preventDefault()}>
      <div className="s-tools">
        <Find label="Search folders" value={query} onChange={setQuery} />
        {photos && sizeButton}
      </div>

      <Wrong>{error}</Wrong>

      {hits || searching ? (
        <div className="ch-folders" aria-live="polite">
          {searching && !hits && <Waiting />}
          {hits?.map((h) => (
            <Folder key={h.id} name={h.name} under={h.path.slice(1, -1).map((p) => p.name).join(' / ')} on={selected === h.id} onClick={() => goTo(h.id)} />
          ))}
          {hits && !hits.length && !searching && <p className="t-body-m muted">No folder has that name.</p>}
        </div>
      ) : (
        <>
          {/* its place is kept, so the folders don't move down when it comes */}
          {!listing && loading && <div className="ch-where" aria-hidden="true" />}
          {listing && here && (
            <div className="ch-where">
              <div className="grow">
                <nav className="ch-crumbs" aria-label="Folder path">
                  {listing.path.map((p, i) =>
                    i === listing.path.length - 1 ? (
                      <b key={p.id} className="t-title-m em" aria-current="location">
                        {p.name}
                      </b>
                    ) : (
                      <span key={p.id}>
                        <button type="button" className="m-btn text xs m-state" onClick={() => open(p.id)}>
                          {p.name}
                        </button>
                        <SymChevronRight />
                      </span>
                    ),
                  )}
                </nav>
                <p className="t-body-m muted" aria-live="polite">
                  {loading ? 'Reading…' : counts || (listing.otherFiles ? '' : 'Empty')}
                </p>
              </div>
              {photos?.onAll && listing.images.length > 1 && listing.images.length <= WHOLE && (
                <button type="button" className="m-btn tonal m-state" disabled={loading || listing.images.every((p) => photos.chosen.some((c) => c.id === p.id))} onClick={() => photos.onAll!(listing.images)}>
                  <SymSelectAll />
                  Choose all {listing.images.length}
                </button>
              )}
              {onPick && !empty && listing.path.length > 1 && (
                <button type="button" className={`m-btn m m-state ch-use${selected === here.id ? ' tonal' : ''}`} disabled={loading || selected === here.id} onClick={() => onPick(here.id, pathNames)}>
                  <SymCheck />
                  <span>{selected === here.id ? 'In use' : `Use “${here.name}”`}</span>
                </button>
              )}
            </div>
          )}
          <div className="ch-folders" aria-busy={loading}>
            {!listing && loading && <Waiting />}
            {listing?.folders.map((f) => (
              <Folder key={f.id} name={f.name} on={selected === f.id} onClick={() => open(f.id)} />
            ))}
          </div>
          {empty && !loading && (
            <div className="ch-none">
              <SymFolderOpen />
              <p className="t-body-l">{listing.otherFiles ? 'Only files the site can’t show (RAW, HEIC or video). Export JPEGs into this folder to use it.' : 'This folder is empty.'}</p>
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

const Folder = ({ name, under, on, onClick }: { name: string; /** where it is */ under?: string; on: boolean; onClick: () => void }) => (
  <button type="button" className="m-item m-state ch-folder" aria-current={on || undefined} onClick={onClick}>
    <SymFolder fill />
    <span className="grow">
      <b>{name}</b>
      {under && <small>{under}</small>}
    </span>
    {on ? <SymCheck /> : <SymChevronRight />}
  </button>
);

/** The shape of the folders while Drive answers. */
const Waiting = () => (
  <>
    <span className="vh" role="status">
      Reading Drive…
    </span>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <span key={i} className="ch-folder ghost" aria-hidden="true" />
    ))}
  </>
);
