import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['es', 'en'],
  defaultLocale: 'es',
  // Spanish lives at the root (/), English under /en
  localePrefix: 'as-needed',
  localeDetection: false,
  pathnames: {
    '/': '/',
    '/access': { es: '/acceso', en: '/access' },
    '/gallery': { es: '/galeria', en: '/gallery' },
    '/gallery/[id]': { es: '/galeria/[id]', en: '/gallery/[id]' },
    '/quote/[token]': { es: '/cotizacion/[token]', en: '/quote/[token]' },
    '/terms': { es: '/terminos', en: '/terms' },
    '/services': { es: '/servicios', en: '/services' },
    '/services/[coverage]': { es: '/servicios/[coverage]', en: '/services/[coverage]' },
    '/work': { es: '/portafolio', en: '/work' },
    '/about': { es: '/sobre-mi', en: '/about' },
    '/work/[slug]': { es: '/obra/[slug]', en: '/work/[slug]' },
  },
});

export type Locale = (typeof routing.locales)[number];
