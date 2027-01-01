/** Something is on its way: a shape that keeps turning into another. `on` puts it on its own disc, for over a photo or a page. */
export function Load({ label, size = 48, on }: { label?: string; size?: number; on?: boolean }) {
  return <span className={on ? 'm-load on' : 'm-load'} style={{ '--size': `${size}px` } as React.CSSProperties} role={label ? 'progressbar' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
