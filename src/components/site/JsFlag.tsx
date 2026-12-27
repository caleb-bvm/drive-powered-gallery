'use client';

import { useLayoutEffect } from 'react';

const FLAG = "document.documentElement.classList.add('js')";

/**
 * Marks <html> with the class js, so photos only start in black and white when they can develop.
 * The inline script does it before the first paint. Changing the language draws <html>
 * again without the class, and scripts don't run then, so the effect puts it back.
 */
export function JsFlag({ locale }: { locale: string }) {
  useLayoutEffect(() => {
    document.documentElement.classList.add('js');
  }, [locale]);
  // React warns about scripts drawn in the browser; as plain text it is only data there
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FLAG }} />;
}
