import { Fragment } from 'react';
import { Flash } from './Marks';

/** A strip of what he photographs. It travels only as the page scrolls. */
export function Ticker({ items }: { items: string[] }) {
  if (!items.length) return null;
  const run = Array.from({ length: Math.ceil(14 / items.length) }, () => items).flat();
  return (
    <div className="ticker" aria-hidden="true">
      <div>
        {run.map((w, i) => (
          <Fragment key={i}>
            <span>{w}</span>
            <Flash />
          </Fragment>
        ))}
      </div>
    </div>
  );
}
