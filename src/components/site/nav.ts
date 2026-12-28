/*
 * The public pages, as the rail and the top bar list them. Contact is not a
 * page: every page ends with the contact footer, so it glides down to it.
 */
export type NavKey = 'home' | 'work' | 'about' | 'services' | 'contact';

export const NAV_HREF = {
  home: '/',
  work: '/portfolio',
  about: '/about',
  services: '/services',
} as const;

/** The nav item a route belongs to: a series under the portfolio, a coverage under services. */
export function navKeyFor(pathname: string): NavKey | null {
  if (pathname === '/') return 'home';
  if (pathname === '/portfolio' || pathname.startsWith('/portfolio/')) return 'work';
  if (pathname === '/about') return 'about';
  if (pathname === '/services' || pathname.startsWith('/services/')) return 'services';
  return null;
}
