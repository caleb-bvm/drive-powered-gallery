import type { CSSProperties } from 'react';

/** The three digits that pass by before the real one, as on a mechanical counter. */
const before = (d: number) => [3, 2, 1].map((k) => (d - k + 10) % 10).join('\n');

/** An amount whose digits can roll in, one after the other. The CSS starts it when its card arrives. */
export function Rolling({ amount }: { amount: string }) {
  return (
    <>
      <span className="sr">{amount}</span>
      <span aria-hidden="true">
        {[...amount].map((ch, i) =>
          /\d/.test(ch) ? (
            <span key={i} className="dg" style={{ '--d': i } as CSSProperties}>
              <span data-before={before(Number(ch))}>{ch}</span>
            </span>
          ) : (
            ch
          ),
        )}
      </span>
    </>
  );
}
