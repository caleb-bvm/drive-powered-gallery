import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { siteDisplay, siteText } from '@/app/fonts';
import { TopBar } from '@/components/site/TopBar';
import { Rail } from '@/components/site/Rail';
import { JsFlag } from '@/components/site/JsFlag';
import { Static } from '@/components/site/retro/Static';
import { Christmas } from '@/components/site/Christmas';
import { getContent } from '@/lib/content';
import { currentGallery } from '@/lib/session';
import { cleanIcon, iconGlyph } from '@/lib/gallery-look';
import { siteUrl } from '@/lib/settings';
import '../tokens.css';
import './site.css';
import './quote.css';
import '../name-marks.css';
import './retro.css';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  themeColor: '#0c0b0b',
  viewportFit: 'cover',
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(await siteUrl()),
    title: { default: t('title'), template: `%s · ${t('title')}` },
    description: t('description'),
    alternates: { canonical: locale === 'es' ? '/' : '/en', languages: { es: '/', en: '/en' } },
    icons: { icon: '/brand/icon.png', apple: '/brand/apple-icon.png' },
    openGraph: { title: t('title'), description: t('description'), images: [{ url: '/brand/share.png', width: 1200, height: 630, alt: 'BVM' }], locale },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [g, content] = await Promise.all([currentGallery(), getContent()]);
  const icon = cleanIcon(g?.album.icon);

  return (
    // JsFlag adds a class to <html> before React starts
    <html lang={locale} className={`${siteDisplay.variable} ${siteText.variable}`} suppressHydrationWarning>
      <body>
        <JsFlag locale={locale} />
        <NextIntlClientProvider>
          <Static />
          <TopBar />
          <Rail prices={!content.servicesOff?.prices} gallery={g ? { id: g.album.id, name: g.album.name, count: g.album.photoCount, glyph: icon && iconGlyph(icon) } : null} />
          {!content.xmasOff && <Christmas />}
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
