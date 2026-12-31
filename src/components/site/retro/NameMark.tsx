/*
 * What is drawn around a client's name when their gallery opens. Each gallery
 * has one (the list is in lib/gallery-look.ts, the motion in app/name-marks.css).
 * Everything is measured in em, so the same drawing serves the page, the show
 * and the small preview of the Studio. At rest each one is complete: with
 * reduced motion nothing moves and nothing is missing.
 */
import type { CSSProperties } from 'react';
import type { HeaderId } from '@/lib/gallery-look';
import { Flash, Orbit } from './Marks';

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const at = (v: Vars) => v as CSSProperties;

const WING = 'M50 46C43 24 27 10 13 15 4 21 8 48 26 54 14 58 16 76 27 83 38 87 47 72 50 58Z';

const Butterfly = ({ x, y, size, wait, from, tilt }: { x: string; y: string; size: number; wait: number; from: string; tilt: number }) => (
  <span className="bfly" style={at({ '--x': x, '--y': y, '--size': `${size}em`, '--at': `${wait}s`, '--from': from, '--tilt': `${tilt}deg` })}>
    <svg viewBox="0 0 100 100">
      <path className="wing" d={WING} />
      <path className="wing r" d={WING} transform="matrix(-1 0 0 1 100 0)" />
      <path className="body" d="M50 38V74M50 40C48 30 43 24 38 22M50 40C52 30 57 24 62 22" />
    </svg>
  </span>
);

const STARS = [
  [-3, 4, 0.3],
  [18, -14, 0.28],
  [38, 104, 0.24],
  [57, -12, 0.2],
  [79, 106, 0.18],
  [99, 84, 0.3],
  [102, -2, 0.5],
];

// left, top (both in % of the name), turn, shape
const BITS = Array.from({ length: 36 }, (_, i) => {
  const edge = i % 3;
  const spread = (i * 37) % 100;
  return {
    x: edge === 2 ? (i % 2 ? 100 + (spread % 9) - 1 : 2 - (spread % 6)) : spread,
    y: edge === 0 ? 8 - ((i * 29) % 41) : edge === 1 ? 88 + ((i * 17) % 31) : (i * 23) % 100,
    turn: (i * 67) % 180,
    wait: ((i * 13) % 30) / 30,
    kind: i % 4,
  };
});

// a stem and its leaves: where each one grows and which way it looks
const LEAVES = [
  [16, 45, -62],
  [22, 47, 38],
  [33, 36, -58],
  [40, 38, 44],
  [52, 28, -50],
  [58, 32, 54],
  [71, 26, -36],
  [76, 31, 66],
  [90, 29, 10],
];

const Sprig = ({ className }: { className: string }) => (
  <svg className={`sprig ${className}`} viewBox="0 0 116 62">
    <path className="line" pathLength={1} d="M3 58C22 40 52 28 92 30" />
    {LEAVES.map(([x, y, turn], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path className="leaf" style={at({ '--n': i })} d="M0 0C5-9 15-9 22 0 15 7 5 7 0 0Z" />
      </g>
    ))}
  </svg>
);

const draw: Record<Exclude<HeaderId, 'none' | 'orbit' | keyof typeof LIKE>, () => React.ReactNode> = {
  crown: () => (
    <svg className="crown" viewBox="0 0 100 74">
      <path className="mark" d="M14 54 5 20 29 36 50 7 71 36 95 20 86 54Z" />
      <path className="mark" d="M15 60H85V70H15Z" />
      {[
        [5, 15],
        [50, 6],
        [95, 15],
      ].map(([x, y]) => (
        <circle key={x} className="star" cx={x} cy={y} r="5.5" />
      ))}
    </svg>
  ),
  butterflies: () => (
    <>
      <Butterfly x="100%" y="6%" size={0.58} wait={0} from="-2.4em, 0.9em" tilt={18} />
      <Butterfly x="72%" y="-10%" size={0.32} wait={0.5} from="1.6em, 0.7em" tilt={-22} />
      <Butterfly x="6%" y="102%" size={0.38} wait={0.9} from="1.9em, -0.5em" tilt={-14} />
    </>
  ),
  starlight: () => STARS.map(([x, y, size], i) => <Flash key={i} className={`s${i}`} style={at({ '--x': `${x}%`, '--y': `${y}%`, '--size': `${size}em`, '--n': i })} />),
  comet: () => (
    <>
      <svg className="tail" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 100C40 99 80 60 100 0 82 64 42 100.5 0 100Z" />
      </svg>
      <Flash />
    </>
  ),
  rays: () => Array.from({ length: 27 }, (_, i) => <i key={i} style={at({ '--k': i / 13 - 1, '--long': i % 2 ? 0.55 : 1, '--n': Math.abs(i - 13) * 0.8 })} />),
  rings: () => (
    <svg className="rings" viewBox="0 0 130 100">
      <circle className="line" pathLength={1} cx="42" cy="60" r="32" transform="rotate(-70 42 60)" />
      <circle className="line two" pathLength={1} cx="84" cy="60" r="32" transform="rotate(200 84 60)" />
      <path className="gem" d="M42 4 54 16 42 28 30 16Z" />
    </svg>
  ),
  heart: () => (
    <>
      <svg className="thread" viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M0 9C18 1 34 3 50 11S84 20 100 18" />
      </svg>
      <svg className="hrt" viewBox="0 0 100 100">
        <path className="line" pathLength={1} d="M0 92C22 92 40 84 52 66 66 46 60 22 42 22 26 22 22 44 34 60 42 72 56 82 62 92 66 76 96 62 96 40 96 20 74 16 64 36" />
      </svg>
    </>
  ),
  laurel: () => (
    <>
      <Sprig className="a" />
      <Sprig className="b" />
    </>
  ),
  signature: () => (
    <>
      <svg className="go" viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M0 13C30 2 70 0 100 4 70 4 32 7 0 13Z" />
      </svg>
      <svg className="back" viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M100 4C74 6 44 10 24 18 46 12.5 76 8 100 4Z" />
      </svg>
      <Flash />
    </>
  ),
  confetti: () => BITS.map((b, i) => <i key={i} className={`k${b.kind}`} style={at({ '--x': `${b.x}%`, '--y': `${b.y}%`, '--turn': `${b.turn}deg`, '--at': `${b.wait}s` })} />),
};

/** The quiet and the Christmas scenes have no drawing of their own here: the one that looks most like each. */
const LIKE = {
  orbits: 'orbit',
  starburst: 'rays',
  sparkles: 'starlight',
  stripes: 'signature',
  lineheart: 'heart',
  globe: 'orbit',
  retrosun: 'rays',
  waves: 'signature',
  tiara: 'crown',
  flutter: 'butterflies',
  links: 'rings',
  daisies: 'laurel',
  snowfall: 'starlight',
  lights: 'starlight',
  xmastree: 'heart',
  ornaments: 'starlight',
  pinegarland: 'laurel',
  northstar: 'starlight',
  pines: 'signature',
} as const satisfies Partial<Record<HeaderId, HeaderId>>;

export function NameMark({ kind: asked }: { kind: HeaderId }) {
  const kind = asked in LIKE ? LIKE[asked as keyof typeof LIKE] : (asked as Exclude<HeaderId, keyof typeof LIKE>);
  if (kind === 'none') return null;
  if (kind === 'orbit') return <Orbit star />;
  return (
    <span className={`nm nm-${kind}`} aria-hidden="true">
      {draw[kind]()}
    </span>
  );
}
