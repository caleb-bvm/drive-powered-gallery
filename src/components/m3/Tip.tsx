/** The name of an icon button, for whoever points at it. Goes inside the button, which carries data-tip and its own aria-label. */
export const Tip = ({ children, at }: { children: React.ReactNode; at?: 'below' | 'beside' }) => (
  <span className={at ? `m-tip ${at}` : 'm-tip'} aria-hidden="true">
    {children}
  </span>
);
