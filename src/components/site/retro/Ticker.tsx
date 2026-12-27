import { Fragment } from 'react';
import { Flash } from './Marks';

/** Times the list repeats in one lap, so a lap is wider than any screen. */
const REPEAT = 3;

/** A strip of what he photographs, always passing by. Two equal laps follow each other, so the loop has no seam. */
export function Ticker({ items }: { items: string[] }) {
  if (!items.length) return null;
  const lap = Array.from({ length: REPEAT }, () => items).flat();
  return (
    <div className="ticker" aria-hidden="true">
      {[0, 1].map((n) => (
        <div key={n}>
          {lap.map((w, i) => (
            <Fragment key={i}>
              <span>{w}</span>
              <Flash />
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
