/*
 * What the public site wears in December: a string of bulbs under the case of
 * the television, a small forest on the horizon of the footer and snowflakes in
 * the ticker. Snow.tsx makes it snow. It all goes with one switch (Studio >
 * Site > Home), and none of it is on quotes or on the galleries of clients,
 * which have Christmas scenes of their own to choose from.
 */
import type { CSSProperties } from 'react';

const ARM = 'M50 50V5M50 21 38 11M50 21 62 11M50 35 41 27M50 35 59 27';

export const FlakeMark = () => (
  <svg className="mk-flash mk-flake" viewBox="0 0 100 100" aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <path key={a} d={ARM} transform={`rotate(${a} 50 50)`} />
    ))}
  </svg>
);

/** One span of the string, from nail to nail; enough of them for the widest screen. */
const SPANS = 16;
const BULBS = Array.from({ length: 6 }, (_, i) => {
  const u = (i + 0.5) / 6;
  return { x: u * 240, y: 2 + 88 * u * (1 - u), turn: (1 - 2 * u) * -16 };
});

export function Bulbs() {
  return (
    <div className="bulbs" aria-hidden="true">
      {Array.from({ length: SPANS }, (_, n) => (
        <svg key={n} viewBox="0 0 240 62">
          <path className="wire" d="M0 2Q120 46 240 2" />
          {BULBS.map(({ x, y, turn }, i) => (
            <g key={i} transform={`translate(${x} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`}>
              <path className="glass" d="M0 5C6 5 9 9.500 9 14.500 9 21 4 27 0 33-4 27-9 21-9 14.500-9 9.500-6 5 0 5Z" />
              <path className="socket" d="M-4-1.500H4V6H-4Z" />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

const PINE = 'M50 4 68 42H59L79 78H67L92 122H56V140H44V122H8L33 78H21L41 42H32Z';
/** Where each stands along the horizon (0 to 1) and how tall it is; the star of the horizon keeps its place at 0.71. */
const FOREST: [number, number, string?][] = [
  [0.045, 0.62],
  [0.085, 1],
  [0.125, 0.74, 'red'],
  [0.155, 0.5],
  [0.235, 0.42],
  // clear of the rail, on a computer
  [0.79, 0.46],
  [0.835, 0.8],
  [0.872, 0.56, 'white'],
  [0.91, 0.95],
];

/** Pines on the edge of the planet that closes a page (Horizon). */
export const Forest = () => (
  <span className="forest" aria-hidden="true">
    {FOREST.map(([x, tall, look = '']) => (
      <svg key={x} className={look} viewBox="0 0 100 140" style={{ left: `${x * 100}%`, '--up': ((220 / 60) * x * (1 - x)).toFixed(3), '--tall': tall } as CSSProperties}>
        <path d={PINE} />
      </svg>
    ))}
  </span>
);
