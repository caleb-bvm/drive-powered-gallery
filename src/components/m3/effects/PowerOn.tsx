'use client';

/** On <html> while the visit starts with the home page turning on. */
export const POWER_ON = 'power-on';

/* The tab remembers that the visit has started until it is closed; with storage blocked, each load is a visit. Never inside a frame: the previews of the Studio. */
const FLAG = `(function(c){if(window.top!==window)return;try{if(sessionStorage.getItem('visit'))return;sessionStorage.setItem('visit','1')}catch(e){}if(/^\\/(en\\/?)?$/.test(location.pathname))c.add('${POWER_ON}')})(document.documentElement.classList)`;

/**
 * The home page turns on like an old television: dark, a line of light across
 * the middle, then the picture opens up and down from it, in the colours of the
 * palette. It is all CSS (effects.css), so it covers the page from the first
 * paint and always ends. It opens the visit, once in each tab; from the first
 * change of page on there is only static (Static.tsx). Studio > Site > Look
 * turns it on and off.
 */
export function PowerOn() {
  return (
    <>
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FLAG }} />
      <div className="fx-crt" aria-hidden="true">
        <i />
        <i />
        <b />
      </div>
    </>
  );
}
