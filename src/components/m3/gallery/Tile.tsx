import { memo } from 'react';
import type { GPhoto } from '@/lib/gallery-types';
import { focusPosition } from '@/lib/site-images';
import { SymCheck, SymDownload, SymFavorite } from '../icons';

interface Props {
  photo: GPhoto;
  n: number;
  /** "Ceremonia, foto 12 de 80": a moment and a place in the story, never the camera's file name. */
  label: string;
  pickLabel: string;
  favLabel: string;
  dlLabel: string;
  /** Its place in the grid, once the page has been measured. */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** Side of the buttons over it. */
  b?: number;
  large: boolean;
  faved: boolean;
  on: boolean;
  selecting: boolean;
  canDownload: boolean;
}

/** One photo of the gallery. Its buttons say what they do with data-act and the grid listens for all of them, so a change draws again only the photos it touches. */
export const Tile = memo(function Tile({ photo: p, n, label, pickLabel, favLabel, dlLabel, x, y, w, h, b, large, faved, on, selecting, canDownload }: Props) {
  const laid = w !== undefined;
  return (
    <li
      className="g-tile"
      data-n={n}
      data-id={p.id}
      data-sel={on || undefined}
      style={laid ? ({ left: x, top: y, width: w, height: h, '--b': `${b}px` } as React.CSSProperties) : ({ '--ar': (p.w / p.h || 1.5).toFixed(3) } as React.CSSProperties)}
    >
      <button type="button" className="open" data-act="open" aria-label={label} aria-pressed={selecting ? on : undefined}>
        <img src={large ? p.lg : p.sm} style={{ objectPosition: focusPosition(p) }} width={p.w} height={p.h} alt="" loading={n < 12 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
      </button>
      <button type="button" className="on pick" data-act="pick" aria-label={pickLabel} aria-pressed={on} tabIndex={selecting ? 0 : -1}>
        <i>
          <SymCheck />
        </i>
      </button>
      <button type="button" className="on fav" data-act="fav" aria-label={favLabel} aria-pressed={faved} tabIndex={selecting ? -1 : 0}>
        <i>
          <SymFavorite fill={faved} />
        </i>
      </button>
      {canDownload && (
        <button type="button" className="on dl" data-act="dl" aria-label={dlLabel} tabIndex={selecting ? -1 : 0}>
          <i>
            <SymDownload />
          </i>
        </button>
      )}
    </li>
  );
});
