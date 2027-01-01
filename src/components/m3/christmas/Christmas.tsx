'use client';

import { usePathname } from '@/i18n/navigation';
import { Garland } from './Garland';
import { Snow } from './Snow';
import { dressed } from './where';
import './christmas.css';

/**
 * The Christmas of the public pages. The garland of wide screens is in the bar
 * (Shell) and the winter scene in the close of each page (Footer). It all goes with
 * one switch: Studio > Site > Home.
 */
export function Christmas() {
  const pathname = usePathname();
  if (!dressed(pathname)) return null;
  return (
    <>
      <Garland at="strip" />
      {/* the terms are for reading */}
      {pathname !== '/terms' && <Snow key={pathname} />}
    </>
  );
}
