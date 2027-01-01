'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Something that opens over the page (a photo, the show) with its own entry in the
 * history, so the Back button of a phone closes it instead of leaving the page.
 * `name` marks the entry: one for each thing that can be open.
 */
export function useEntry<T>(name: string) {
  const [open, setOpen] = useState<T | null>(null);
  const show = useCallback(
    (value: T) => {
      try {
        // the page may move under what is open (to the photo it closes on): going back must not undo it
        if (!window.history.state?.[name]) {
          window.history.scrollRestoration = 'manual';
          window.history.pushState({ ...window.history.state, [name]: true }, '');
          // only the entry it goes back to: reloaded with this open, the page stays where it was
          window.history.scrollRestoration = 'auto';
        }
      } catch {}
      setOpen(() => value);
    },
    [name],
  );
  const close = useCallback(() => {
    if (window.history.state?.[name]) window.history.back();
    else setOpen(null);
  }, [name]);
  useEffect(() => {
    const on = () => {
      if (window.history.state?.[name]) return;
      window.history.scrollRestoration = 'auto';
      setOpen(null);
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, [name]);
  /** Another value while it is open, without another entry. */
  return { open, show, close, set: setOpen };
}
