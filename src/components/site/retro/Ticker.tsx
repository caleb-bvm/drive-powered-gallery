import { Fragment } from 'react';
import { Ornament } from './Christmas';

/** Times the list repeats in one lap, so a lap is wider than any screen. */
const REPEAT = 3;

/** A strip of what he photographs, always passing by. Two equal laps follow each other, so the loop has no seam. */
export function Ticker({ items, xmas }: { items: string[]; /** Christmas ornaments between the words, instead of dots */ xmas?: boolean }) {
  if (!items.length) return null;
  const lap = Array.from({ length: REPEAT }, () => items).flat();
  return (
    <div className="ticker" aria-hidden="true">
      {[0, 1].map((n) => (
        <div key={n}>
          {lap.map((w, i) => (
            <Fragment key={i}>
              <span>{w}</span>
              {xmas ? <Ornament n={i} /> : <i className="dot" />}
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
