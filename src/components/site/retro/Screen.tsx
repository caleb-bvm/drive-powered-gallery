'use client';

import { usePathname } from '@/i18n/navigation';

/** The curved glass every public page is seen through. Client galleries and quotes stay clear of it. */
export function Screen() {
  const pathname = usePathname();
  if (pathname === '/gallery' || pathname.startsWith('/quote')) return null;
  return (
    <svg className="screen" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M-1-1H101V101H-1ZM1.3 5.4Q1.2 2.3 3.2 1.9Q50-.4 96.8 1.9Q98.8 2.3 98.7 5.4Q100.3 50 98.7 94.6Q98.8 97.7 96.8 98.1Q50 100.4 3.2 98.1Q1.2 97.7 1.3 94.6Q-.3 50 1.3 5.4Z"
      />
    </svg>
  );
}
