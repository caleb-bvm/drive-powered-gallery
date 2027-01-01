import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { isExpressive } from '@/lib/site-interface';
import { routing } from './i18n/routing';

const languages = createMiddleware(routing);

/**
 * The language first and then the interface. Each interface is a whole tree of
 * pages with its own root layout, so neither loads anything of the other: the
 * original one in app/[locale] and Material 3 Expressive in app/expressive/[locale].
 * The addresses are the same in both; visitors never see the second folder.
 */
export default async function proxy(request: NextRequest) {
  const res = languages(request);
  // a change of address (/es/about to /about) says nothing about the interface
  if (res.headers.has('location') || !(await isExpressive())) return res;
  const to = new URL(res.headers.get('x-middleware-rewrite') ?? request.url);
  to.pathname = `/expressive${to.pathname}`;
  res.headers.delete('x-middleware-next');
  res.headers.set('x-middleware-rewrite', to.toString());
  return res;
}

export const config = {
  // Everything except the Studio, API routes, Next internals and static files
  matcher: [
    '/((?!api|studio|_next|_vercel|sample|.*\\..*).*)',
    // in English, whatever it has: a wrong address with a dot gets the 404 of the interface that is on
    '/en/:path*',
    // with a dot too (/expressive/es.rsc): the folder is never an address of its own, and passing here is what makes it a 404
    '/expressive/:path*',
  ],
};
