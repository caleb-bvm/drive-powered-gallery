'use client';

import { useState } from 'react';
import { Dialog } from './form';
import { driveThumb, FolderBrowser, type DrivePhoto } from './FolderBrowser';
import { Tray } from './photos';

/** The library on Drive in a window, to choose one photo or several, from one folder or from many. */
export function DrivePicker({ multiple, onPick, onClose }: { multiple: boolean; onPick: (photos: DrivePhoto[]) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<DrivePhoto[]>([]);
  const n = chosen.length;
  const use = (photos: DrivePhoto[]) => (onClose(), onPick(photos));
  const toggle = (p: DrivePhoto) => setChosen((l) => (!multiple ? [p] : l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : [...l, p]));
  return (
    <Dialog
      title={multiple ? 'Photos from Drive' : 'Photo from Drive'}
      size="tall"
      dirty={n > 0}
      onClose={onClose}
      foot={
        <>
          <Tray photos={chosen.map((p) => ({ ...p, thumb: driveThumb(p.id) }))} onDrop={(id) => setChosen((l) => l.filter((x) => x.id !== id))} />
          <button type="button" className="m-btn m-state" disabled={!n} onClick={() => use(chosen)}>
            {!multiple ? 'Use this photo' : n > 1 ? `Add ${n} photos` : 'Add photo'}
          </button>
        </>
      }
    >
      <FolderBrowser photos={{ chosen, onToggle: toggle, onAll: multiple ? (all) => setChosen((l) => [...l, ...all.filter((p) => !l.some((x) => x.id === p.id))]) : undefined, onUse: multiple ? undefined : (p) => use([p]) }} />
    </Dialog>
  );
}
