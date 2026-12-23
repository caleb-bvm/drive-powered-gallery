import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { siteDisplay, siteText } from '@/app/fonts';
import { TopBar } from '@/components/site/TopBar';
import { Rail } from '@/components/site/Rail';
import { Screen } from '@/components/site/retro/Screen';
import { currentGallery } from '@/lib/session';
import { env } from '@/lib/env';
import '../tokens.css';
import './site.css';
import './quote.css';
import './retro.css';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  themeColor: '#0c0b13',
  viewportFit: 'cover',
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: t('title'), template: `%s · ${t('title')}` },
    description: t('description'),
    alternates: { canonical: locale === 'es' ? '/' : '/en', languages: { es: '/', en: '/en' } },
    openGraph: { title: t('title'), description: t('description'), images: ['/sample/hero1.jpg'], locale },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const g = await currentGallery();

  return (
    // The inline script marks that JS runs, so photos only start dark when they can develop.
    <html lang={locale} className={`${siteDisplay.variable} ${siteText.variable}`} suppressHydrationWarning>
      <body>
        <Script id="js-flag" strategy="beforeInteractive">
          {"document.documentElement.classList.add('js')"}
        </Script>
        <NextIntlClientProvider>
          <Screen />
          <TopBar />
          <Rail gallery={g ? { name: g.album.name, count: g.album.photoCount } : null} />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
