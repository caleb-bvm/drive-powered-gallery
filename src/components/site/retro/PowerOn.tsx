'use client';

import { useEffect } from 'react';

/**
 * The home page turns on like an old television: black, a line of light across
 * the middle, then the picture opens up and down from it. It is all CSS
 * (retro.css), so it covers the page from the first paint and always ends.
 */
export function PowerOn() {
  // Reloading turns it on again from the top of the page, not from where it was left.
  // Only leaving the document says so: moving inside the site still returns to the same spot.
  useEffect(() => {
    const auto = () => (history.scrollRestoration = 'auto');
    const manual = () => (history.scrollRestoration = 'manual');
    auto();
    window.addEventListener('pagehide', manual);
    window.addEventListener('pageshow', auto);
    return () => {
      window.removeEventListener('pagehide', manual);
      window.removeEventListener('pageshow', auto);
    };
  }, []);
  return (
    <div className="crt" aria-hidden="true">
      <i />
      <i />
      <b />
    </div>
  );
}
