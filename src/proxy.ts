import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

/** The language of each visit: Spanish at the root, English under /en. */
export default createMiddleware(routing);

export const config = {
  // Everything except the Studio, API routes, Next internals and static files
  matcher: [
    '/((?!api|studio|_next|_vercel|sample|.*\\..*).*)',
    // in English, whatever it has: a wrong address with a dot gets the 404 of the site
    '/en/:path*',
  ],
};
