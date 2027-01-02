'use client';

/* The cover of an album: where it is cut, how it looks there and the window that chooses the part that shows. */
import type { CSSProperties } from 'react';
import type { Focus, Img } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { Cut, PhotoDialog, type CropFrame } from './photos';

/** Typical shapes of the screen the cover fills when the gallery opens. The email gives an upright one its own shape (deliveryTop in src/lib/email/art.ts); a wide one is cut there as on a computer. */
const coverFrames = (img: Img): CropFrame[] => [
  { id: 'wide', name: 'Computer', ratio: 1.6 },
  { id: 'tall', name: 'Phone', ratio: 0.5 },
  ...(ratioOf(img) < 1 ? [{ id: 'mail', name: 'Email', ratio: 1200 / 1122 }] : []),
];

/** How the cover opens in each place; pressing it leads to where it is changed. */
export const CoverCuts = ({ img, label = 'Choose what shows of the cover', onPress }: { img: Img; label?: string; onPress: () => void }) => (
  <button type="button" className="al-cuts m-state" style={{ '--sum': coverFrames(img).reduce((n, f) => n + f.ratio, 0) } as CSSProperties} aria-label={label} onClick={onPress}>
    {coverFrames(img).map((f) => (
      <span key={f.id} style={{ '--r': f.ratio } as CSSProperties}>
        <Cut img={img} ratio={f.ratio} />
        {f.name}
      </span>
    ))}
  </button>
);

export const CoverDialog = ({ img, onFocus, onAuto, onClose }: { img: Img; onFocus: (f: Focus) => void; /** back to the part found by itself, when another was chosen */ onAuto?: () => void; onClose: () => void }) => (
  <PhotoDialog title="What shows of the cover" img={img} frames={coverFrames(img)} onFocus={onFocus} onRemove={onAuto} removeLabel="Back to automatic" onClose={onClose} />
);
