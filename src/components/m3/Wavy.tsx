/*
 * Wavy progress, with a known value from 0 to 1. The part done is a wave and the
 * rest a plain line. They are only drawings: whoever uses them says the progress
 * in words, or passes `label`.
 */

const f = (n: number) => n.toFixed(2);

/** A ring around something, for instance a play button. */
export function WavyRing({ value, size = 56, width = 4, waves = 12, label, className }: { value: number; size?: number; width?: number; waves?: number; label?: string; className?: string }) {
  const amp = 1.6;
  const r = size / 2 - width / 2 - amp;
  const c = size / 2;
  const pts = Array.from({ length: 241 }, (_, i) => {
    const a = (i / 240) * 2 * Math.PI;
    const d = r + amp * Math.sin(a * waves);
    return `${i ? 'L' : 'M'}${f(c + d * Math.sin(a))} ${f(c - d * Math.cos(a))}`;
  }).join('');
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg className={`m-wave${className ? ` ${className}` : ''}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} strokeWidth={width} {...bar(v, label)}>
      <circle className="track" cx={c} cy={c} r={r} pathLength={100} strokeDasharray={v <= 0 ? undefined : `${Math.max(0, 100 - v * 100 - 8)} 200`} strokeDashoffset={-(v * 100 + 4)} transform={`rotate(-90 ${c} ${c})`} opacity={v >= 0.96 ? 0 : 1} />
      <path className="done" d={pts} pathLength={100} strokeDasharray={`${v * 100} 200`} opacity={v > 0 ? 1 : 0} />
    </svg>
  );
}

/** A line as wide as its place. */
export function WavyLine({ value, label, className }: { value: number; label?: string; className?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const W = 400;
  // drawn only as far as it goes: dashes are measured on the screen, and a line wider than W would stop short
  const pts = Array.from({ length: 201 }, (_, i) => `${i ? 'L' : 'M'}${f((i / 200) * v * W)} ${f(6 + 3 * Math.sin((i / 200) * v * W * ((2 * Math.PI) / 40)))}`).join('');
  return (
    <svg className={`m-wave${className ? ` ${className}` : ''}`} width="100%" height={12} viewBox={`0 0 ${W} 12`} preserveAspectRatio="none" strokeWidth={4} {...bar(v, label)}>
      <path className="track" d={`M${f(Math.min(W - 2, v * W + 8))} 6H${W - 2}`} vectorEffect="non-scaling-stroke" opacity={v >= 0.98 ? 0 : 1} />
      <path className="done" d={pts} vectorEffect="non-scaling-stroke" opacity={v > 0 ? 1 : 0} />
    </svg>
  );
}

const bar = (v: number, label?: string) => (label ? { role: 'progressbar', 'aria-label': label, 'aria-valuenow': Math.round(v * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 } : { 'aria-hidden': true });
