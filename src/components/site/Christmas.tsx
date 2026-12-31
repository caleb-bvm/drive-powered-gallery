'use client';

import { usePathname } from '@/i18n/navigation';
import { Bulbs } from './retro/Christmas';
import { Snow } from './Snow';

/** The Christmas of the public site. Quotes and the galleries of clients stay as they are. */
export function Christmas() {
  const pathname = usePathname();
  if (/^\/(quote|gallery)/.test(pathname)) return null;
  return (
    <>
      <Bulbs />
      <Snow />
    </>
  );
}
