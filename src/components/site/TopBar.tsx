'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { IconKey } from '@/components/icons';
import { glideToSection, type Section } from './glide';
import { useSectionLink } from './Rail';

const LINKS: [Section, string][] = [
  ['series', 'workShort'],
  ['about', 'about'],
  ['services', 'services'],
  ['contact', 'contact'],
];

/** The wide-screen navigation. Phones and tablets use the dock (Rail) instead. */
export function TopBar({ gallery }: { gallery: { name: string; count: number } | null }) {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<{ token?: string; slug?: string }>();
  // Dynamic routes (the quote page, a series) need their params to switch language
  const href = (params.token ? { pathname, params: { token: params.token } } : params.slug ? { pathname, params: { slug: params.slug } } : pathname) as '/';
  const [solid, setSolid] = useState(false);
  const nav = useSectionLink();
  // The client gallery keeps its own frame: just the title and the language
  const inGallery = pathname === '/gallery';

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <header className={`top gut${solid ? ' solid' : ''}`}>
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
        Caleb&apos;s Gallery
      </Link>
      {!inGallery && (
        <nav className="topnav" aria-label={t('sections')}>
          {LINKS.map(([k, label]) =>
            // Services has its own page: link there from everywhere except the home page, where it glides
            k === 'services' && !nav.onHome ? (
              <Link key={k} href="/services" aria-current={pathname === '/services' ? 'page' : undefined}>
                {t(label)}
              </Link>
            ) : (
              <Link key={k} href={nav.href(k)} onClick={nav.onClick(k)}>
                {t(label)}
              </Link>
            ),
          )}
          {gallery && (
            <Link href="/gallery" title={t('galleryHint', { name: gallery.name, count: gallery.count })}>
              {t('gallery')}
            </Link>
          )}
          <Link className="tkey" href="/access" aria-current={pathname === '/access' ? 'page' : undefined}>
            <IconKey />
            {t('key')}
          </Link>
        </nav>
      )}
      <div className="lang" role="group" aria-label={t('language')}>
        {/* pathname is the internal route; next-intl maps it to /acceso or /access */}
        <Link href={href} locale="es" aria-current={locale === 'es'} lang="es" scroll={false}>
          ES
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={href} locale="en" aria-current={locale === 'en'} lang="en" scroll={false}>
          EN
        </Link>
      </div>
    </header>
  );
}
