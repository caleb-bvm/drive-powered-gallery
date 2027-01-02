'use client';

import { useState } from 'react';
import type { LeftOut } from '@/lib/left-out';
import { SymAddPhotoAlternate } from '@/components/m3/icons';
import { Card } from './form';
import { driveThumb } from './FolderBrowser';
import { Sheet } from './photos';

/** The photos of the folder that were left out of the album, to put some in after all. */
export function LeftOutCard({ photos, pending, onAdd }: { photos: LeftOut[]; pending: boolean; onAdd: (ids: string[]) => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  // one that was just added is no longer here
  const ids = chosen.filter((id) => photos.some((p) => p.id === id));
  if (!photos.length) return null;
  return (
    <Card
      title="Left out"
      hint="In the Drive folder, but not in the album. Syncing doesn’t add them. Press the ones you want to put in."
      aside={
        <button type="button" className="m-btn tonal m-state" disabled={!ids.length || pending} onClick={() => onAdd(ids)}>
          <SymAddPhotoAlternate />
          {ids.length ? `Add ${ids.length} to the album` : 'Add to the album'}
        </button>
      }
    >
      <Sheet photos={photos.map((p) => ({ ...p, thumb: driveThumb(p.id) }))} chosen={ids} onPick={(id) => setChosen(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} />
    </Card>
  );
}
