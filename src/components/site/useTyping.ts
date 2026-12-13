'use client';

import { useEffect, useState } from 'react';

const FIELDS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), select, textarea, [contenteditable=""], [contenteditable="true"]';

/** True while a text field or select has focus: on phones the keyboard is up, so the dock steps aside. */
export function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = document.activeElement;
      setTyping(!!el && el instanceof HTMLElement && el.matches(FIELDS));
    };
    const onOut = () => setTimeout(check, 0);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', onOut);
    };
  }, []);
  return typing;
}
