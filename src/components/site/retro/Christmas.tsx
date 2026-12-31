/*
 * What the public site wears in December: a garland with coloured bulbs under
 * the header (Garland.tsx), a forest with its lights on the horizon of the
 * footer (Forest.tsx), snow (Snow.tsx) and, here, the ornaments of the ticker.
 * It all goes with one switch (Studio > Site > Home), and none of it is on
 * quotes or on the galleries of clients, which have Christmas scenes of their
 * own to choose from.
 */
const ARM = 'M50 50V8M50 23 38 13M50 23 62 13M50 37 41 29M50 37 59 29';

const FLAKE = (
  <g fill="none" stroke="#bfe6ff" strokeWidth="6" strokeLinecap="round">
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <path key={a} d={ARM} transform={`rotate(${a} 50 50)`} />
    ))}
  </g>
);
/** One of the bulbs of the garland, lit. */
const lamp = (glass: string, hot: string, turn: number) => (
  <g transform={`rotate(${turn} 50 50)`}>
    <path fill={glass} d="M50 24c17 2 24 15 24 29 0 18-13 31-24 45-11-14-24-27-24-45 0-14 7-27 24-29Z" />
    <path fill={hot} d="M50 34c10 1 14 10 14 19 0 12-8 21-14 29-6-8-14-17-14-29 0-9 4-18 14-19Z" />
    <path fill="#2f5c45" d="M39 4h22v23H39z" />
  </g>
);
/** A glass ball with the pressed dish of the old ones. */
const ball = (glass: string, rim: string) => (
  <>
    <path fill="#d9a94f" d="M42 9h16v14H42z" />
    <circle cx="50" cy="57" r="37" fill={glass} />
    <circle cx="50" cy="57" r="24" fill={rim} />
    <circle cx="50" cy="57" r="16" fill={glass} />
    <circle cx="50" cy="57" r="8" fill="#fff3d0" />
    <ellipse cx="29" cy="37" rx="9" ry="4.5" fill="#fff" opacity="0.85" transform="rotate(-45 29 37)" />
  </>
);

/** In the order they pass, each with the colour of its glow. */
const ORNAMENTS = [
  { glow: '#ffb02e', draw: lamp('#ffb02e', '#fff0c4', 14) },
  { glow: '#8fd0ff', draw: FLAKE },
  { glow: '#26d668', draw: lamp('#26d668', '#d6ffe2', -12) },
  { glow: '#ff5c9e', draw: ball('#c2286a', '#ffc766') },
  { glow: '#4a97ff', draw: lamp('#3f8dff', '#d8eaff', 10) },
  { glow: '#8fd0ff', draw: FLAKE },
  { glow: '#ffb02e', draw: ball('#0f7f58', '#ffc766') },
];

/** A small ornament with its light around it. */
export function Ornament({ n }: { n: number }) {
  const { glow, draw } = ORNAMENTS[n % ORNAMENTS.length];
  return (
    <i className="orn" style={{ color: glow }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {draw}
      </svg>
    </i>
  );
}
