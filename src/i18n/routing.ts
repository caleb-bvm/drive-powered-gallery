import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['es', 'en'],
  defaultLocale: 'es',
  // Spanish lives at the root (/), English under /en
  localePrefix: 'as-needed',
  localeDetection: false,
  // the same address in both languages, in English; the old Spanish ones are in lib/old-addresses.ts
  pathnames: {
    '/': '/',
    '/access': '/access',
    '/gallery': '/gallery',
    '/gallery/[id]': '/gallery/[id]',
    '/quote/[token]': '/quote/[token]',
    '/terms': '/terms',
    '/services': '/services',
    '/services/[coverage]': '/services/[coverage]',
    '/portfolio': '/portfolio',
    '/portfolio/[slug]': '/portfolio/[slug]',
    '/about': '/about',
  },
});

export type Locale = (typeof routing.locales)[number];
