/*
 * The drawn marks of the site. The flash (an eight-point burst, as a camera
 * flash fires), the orbit that swings around a title, and the postmark.
 */

const BURST = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 16; k++) {
    const r = k % 2 ? 6.5 : k % 4 === 0 ? 50 : 27;
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();

export const Flash = ({ className = '' }: { className?: string }) => (
  <svg className={`mk-flash ${className}`} viewBox="0 0 100 100" aria-hidden="true">
    <path d={BURST} fill="currentColor" />
  </svg>
);

/** A ring that is thin on one side and thick on the other, drawn once when it appears. */
export const Orbit = ({ className = '' }: { className?: string }) => (
  <span className={`mk-orbit ${className}`} aria-hidden="true">
    <svg viewBox="0 0 400 150" preserveAspectRatio="none">
      <mask id="orbit-draw" maskUnits="userSpaceOnUse" x="-10" y="-10" width="420" height="170">
        <ellipse cx="200" cy="75" rx="197" ry="71" pathLength={1} fill="none" stroke="#fff" strokeWidth="14" />
      </mask>
      <path
        mask="url(#orbit-draw)"
        fill="currentColor"
        fillRule="evenodd"
        d="M0 75a200 74 0 1 0 400 0a200 74 0 1 0-400 0ZM1 74a199.2 71.6 0 1 1 398.4 0a199.2 71.6 0 1 1-398.4 0Z"
      />
    </svg>
    <Flash />
  </span>
);

/** A round postmark: words around the edge, his signature in the middle. It turns as the page scrolls. */
export function Postmark({ words, className = '' }: { words: string[]; className?: string }) {
  const line = words.map((w) => `${w}  •  `).join('');
  return (
    <span className={`mk-post ${className}`} aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <defs>
          <path id="post-ring" d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0" />
        </defs>
        <circle cx="100" cy="100" r="97" />
        <circle cx="100" cy="100" r="63" />
        <text>
          <textPath href="#post-ring" textLength="484" lengthAdjust="spacing">
            {line}
          </textPath>
        </text>
      </svg>
      <i />
    </span>
  );
}
