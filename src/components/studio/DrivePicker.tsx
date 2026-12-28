'use client';

import { useState } from 'react';
import { Dialog } from './form';
import { FolderBrowser, type DrivePhoto } from './FolderBrowser';

/** The library on Drive in a window, to choose one photo or several, from one folder or from many. */
export function DrivePicker({ multiple, onPick, onClose }: { multiple: boolean; onPick: (photos: DrivePhoto[]) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<DrivePhoto[]>([]);
  const n = chosen.length;
  const use = (photos: DrivePhoto[]) => (onClose(), onPick(photos));
  const toggle = (p: DrivePhoto) => setChosen((l) => (!multiple ? [p] : l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : [...l, p]));
  return (
    <Dialog
      title={multiple ? 'Photos from Drive' : 'Photo from Drive'}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <div className="acts">
            <span className="small" aria-live="polite">
              {!n ? 'Nothing chosen yet' : multiple ? `${n} chosen` : chosen[0].name}
            </span>
            {multiple && n > 0 && (
              <button type="button" className="copy" onClick={() => setChosen([])}>
                Clear
              </button>
            )}
          </div>
          <div className="acts">
            <button type="button" className="pill quiet" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="pill solid" disabled={!n} onClick={() => use(chosen)}>
              {!multiple ? 'Use this photo' : n > 1 ? `Add ${n} photos` : 'Add photo'}
            </button>
          </div>
        </>
      }
    >
      <FolderBrowser photos={{ chosen, onToggle: toggle, onUse: multiple ? undefined : (p) => use([p]) }} />
    </Dialog>
  );
}
