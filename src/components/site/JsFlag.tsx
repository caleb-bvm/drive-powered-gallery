'use client';

import { useLayoutEffect } from 'react';
import { POWER_ON } from './retro/PowerOn';

// The tab remembers that the visit has started until it is closed; with storage blocked, each load is a visit.
const FLAG = `(function(c){c.add('js');try{if(sessionStorage.getItem('visit'))return;sessionStorage.setItem('visit','1')}catch(e){}if(/^\\/(en\\/?)?$/.test(location.pathname))c.add('${POWER_ON}')})(document.documentElement.classList)`;

/**
 * Marks <html> with the class js, so photos only start in black and white when they can develop,
 * and with the one that turns the home page on when the visit starts there.
 * The inline script does it before the first paint. Changing the language draws <html>
 * again without the classes, and scripts don't run then, so the effect puts js back.
 */
export function JsFlag({ locale }: { locale: string }) {
  useLayoutEffect(() => {
    document.documentElement.classList.add('js');
  }, [locale]);
  // React warns about scripts drawn in the browser; as plain text it is only data there
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FLAG }} />;
}
