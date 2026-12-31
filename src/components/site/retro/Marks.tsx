/*
 * The drawn marks of the site. The horizon that closes a page, and what
 * the header of a client's gallery can wear: the orbit that swings around a title
 * and the flash (an eight-point burst), which appears nowhere else.
 */
import { useId, type CSSProperties } from 'react';

const BURST = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 16; k++) {
    const r = k % 2 ? 6.5 : k % 4 === 0 ? 50 : 27;
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();

export const Flash = ({ className = '', style }: { className?: string; style?: CSSProperties }) => (
  <svg className={`mk-flash ${className}`} style={style} viewBox="0 0 100 100" aria-hidden="true">
    <path d={BURST} fill="currentColor" />
  </svg>
);

/** A ring that is thin on one side and thick on the other, drawn once when it appears. */
export function Orbit({ className = '', star }: { className?: string; /** with a flash on it: only in the galleries of clients */ star?: boolean }) {
  // every ring needs its own mask: two with one name would share the first one, already drawn
  const mask = `orbit${useId()}`;
  return (
    <span className={`mk-orbit ${className}`} aria-hidden="true">
      <svg viewBox="0 0 400 150" preserveAspectRatio="none">
        <mask id={mask} maskUnits="userSpaceOnUse" x="-10" y="-10" width="420" height="170">
          <ellipse cx="200" cy="75" rx="197" ry="71" pathLength={1} fill="none" stroke="#fff" strokeWidth="14" />
        </mask>
        <path
          mask={`url(#${mask})`}
          fill="currentColor"
          fillRule="evenodd"
          d="M0 75a200 74 0 1 0 400 0a200 74 0 1 0-400 0ZM1 74a199.2 71.6 0 1 1 398.4 0a199.2 71.6 0 1 1-398.4 0Z"
        />
      </svg>
      {star && <Flash />}
    </span>
  );
}

/** The edge of a dark planet with a red light coming over it. The end of a page sets behind it. */
export const Horizon = () => (
  <span className="mk-horizon" aria-hidden="true">
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none">
      <path className="ground" d="M0 60Q720-50 1440 60Z" />
      <path className="light" d="M0 60Q720-50 1440 60Q800-31 0 60Z" />
    </svg>
  </span>
);
