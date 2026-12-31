'use client';

import { usePathname } from '@/i18n/navigation';
import { Garland } from './retro/Garland';
import { Snow } from './Snow';

/** The Christmas of the public site. Quotes and the galleries of clients stay as they are. */
export function Christmas() {
  const pathname = usePathname();
  if (/^\/(quote|gallery)/.test(pathname)) return null;
  return (
    <>
      <Garland />
      <Snow />
    </>
  );
}
