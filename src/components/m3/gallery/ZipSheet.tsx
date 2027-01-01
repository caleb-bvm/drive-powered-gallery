import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { GPhoto } from '@/lib/gallery-types';
import { splitParts } from '@/lib/zipparts';
import { SymCheck, SymDownload, SymFolderZip } from '../icons';
import { Sheet } from '../Sheet';

export type ZipSet = 'all' | 'favs' | 'sel';

export const human = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : `${Math.max(0.1, b / 1024 ** 2).toFixed(0)} MB`);
export const bytes = (photos: GPhoto[]) => photos.reduce((s, p) => s + p.size, 0);

/** The originals in ZIP files of about 2 GB each: the whole gallery, the favourites or the photos picked. */
export function ZipSheet({
  galleryId,
  zip,
  onPick,
  onClose,
  onStart,
  sets,
}: {
  galleryId: string;
  /** null: closed. */
  zip: ZipSet | null;
  onPick: (z: ZipSet) => void;
  onClose: () => void;
  onStart: () => void;
  sets: Record<ZipSet, GPhoto[]>;
}) {
  const t = useTranslations('gallery');
  // while it leaves it still says what it said
  const last = useRef<ZipSet>('all');
  if (zip) last.current = zip;
  const kind = last.current;
  const set = sets[kind];
  const parts = splitParts(set.map((p) => ({ ...p, sizeBytes: p.size })));
  const title = kind === 'sel' ? t('zipSelTitle') : t('zipTitle');
  return (
    <Sheet open={!!zip} onClose={onClose} label={title} className="g-zip">
      <div className="head">
        <span className="m-shape" aria-hidden="true">
          <SymFolderZip />
        </span>
        <h2 className="t-headline-s em">{title}</h2>
      </div>
      {kind !== 'sel' && sets.favs.length > 0 && (
        <div className="m-seg" role="group" aria-label={t('zipWhich')}>
          {(['all', 'favs'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => onPick(k)}>
              {kind === k && <SymCheck />}
              {t(k === 'all' ? 'zipAll' : 'zipFavs', { count: sets[k].length })}
            </button>
          ))}
        </div>
      )}
      <p className="t-body-m muted">{t('zipSub', { count: set.length, size: human(bytes(set)) })}</p>
      <ul className="m-list">
        {parts.map((part, i) => (
          <li key={`${kind}${i}`}>
            <div className="m-item">
              <span className="grow">
                <b>{t('zipPart', { n: i + 1, total: parts.length })}</b>
                <small>{t('zipPartSize', { count: part.length, size: human(bytes(part)) })}</small>
              </span>
              {kind === 'sel' ? (
                // a picked set can be long, so it goes as a form post; the answer is a download
                <form method="post" action={`/api/gallery/zip?g=${galleryId}`} onSubmit={onStart}>
                  <input type="hidden" name="ids" value={part.map((p) => p.id).join(',')} />
                  <input type="hidden" name="part" value={i + 1} />
                  <input type="hidden" name="parts" value={parts.length} />
                  <button className="m-btn m-state" type="submit">
                    <SymDownload />
                    {t('download')}
                  </button>
                </form>
              ) : (
                <a className="m-btn m-state" href={`/api/gallery/zip?g=${galleryId}&set=${kind}&part=${i + 1}`} download onClick={onStart}>
                  <SymDownload />
                  {t('download')}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="end">
        <button type="button" className="m-btn text m-state" onClick={onClose}>
          {t('close')}
        </button>
      </div>
    </Sheet>
  );
}
