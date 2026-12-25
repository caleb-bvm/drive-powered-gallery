'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { glideToSection } from './glide';
import { Flash } from './retro/Marks';
import { translateSlug } from '@/lib/coverage';

/** The top of the television's case: the name on its plate, and the language, a lamp lit on the one in use. Every section, client access included, is in the floating rail (a dock on phones). */
export function TopBar() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<{
    id?: string;
    token?: string;
    slug?: string;
    coverage?: string;
  }>();
  // Dynamic routes (a gallery, the quote page, a series, a coverage) need their params to switch language; a coverage slug is translated
  const hrefIn = (to: 'es' | 'en') =>
    (params.id
      ? { pathname, params: { id: params.id } }
      : params.token
      ? { pathname, params: { token: params.token } }
      : params.slug
        ? { pathname, params: { slug: params.slug } }
        : params.coverage
          ? {
              pathname,
              params: { coverage: translateSlug(params.coverage, to) },
            }
          : pathname) as '/';
  return (
    <header className="top gut">
      <Link
        className="brand"
        href="/"
        onClick={(e) => {
          if (pathname === '/') {
            e.preventDefault();
            glideToSection('home');
          }
        }}
      >
        <Flash />
        Caleb&apos;s Gallery
      </Link>
      <div className="lang" role="group" aria-label={t('language')}>
        {/* pathname is the internal route; next-intl maps it to /acceso or /access */}
        <Link href={hrefIn('es')} locale="es" aria-current={locale === 'es'} lang="es" scroll={false}>
          ES
        </Link>
        <Link href={hrefIn('en')} locale="en" aria-current={locale === 'en'} lang="en" scroll={false}>
          EN
        </Link>
      </div>
    </header>
  );
}
