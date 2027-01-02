import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { siteFlex } from '../fonts';
import { Christmas } from '@/components/m3/christmas/Christmas';
import { RailFlag } from '@/components/m3/Rail';
import { Shell } from '@/components/m3/Shell';
import { PowerOn } from '@/components/m3/effects/PowerOn';
import { Static } from '@/components/m3/effects/Static';
import { Ripple } from '@/components/m3/Ripple';
import { SnackHost } from '@/components/m3/Snack';
import { getContent } from '@/lib/content';
import { siteSchemeCss, themeColors } from '@/lib/m3-scheme';
import { whatsappLink } from '@/lib/pricing';
import { currentGallery } from '@/lib/session';
import { siteUrl } from '@/lib/settings';
import '@/components/m3/shapes.css';
import '@/components/m3/tokens.css';
import '@/components/m3/components.css';
import '@/components/m3/carousel.css';
import '@/components/m3/lens.css';
import '@/components/m3/shell.css';
import '@/components/m3/site/site.css';
import '@/components/m3/effects/effects.css';

/*
 * The root of the Material 3 Expressive interface. It shares no style with the
 * original one: src/proxy.ts sends each visit to one of the two.
 */

export const dynamic = 'force-dynamic';

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: themeColors((await getContent()).ui), viewportFit: 'cover' };
}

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

export default async function ExpressiveLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [g, content, t] = await Promise.all([currentGallery(), getContent(), getTranslations('home')]);

  return (
    <html lang={locale} className={siteFlex.variable} suppressHydrationWarning>
      <body>
        <RailFlag locale={locale} />
        {!content.powerOff && <PowerOn />}
        <style dangerouslySetInnerHTML={{ __html: siteSchemeCss(content.ui) }} />
        <NextIntlClientProvider>
          <SnackHost>
            <Shell
              xmas={!content.xmasOff}
              gallery={g ? { id: g.album.id, name: g.album.name, count: g.album.photoCount } : null}
              contact={{
                whatsapp: whatsappLink(content.contact.phone, t('contactText')),
                email: content.contact.email,
                instagram: content.contact.instagram.replace(/^@/, ''),
              }}
            />
            {!content.xmasOff && <Christmas />}
            {!content.staticOff && <Static />}
            {children}
          </SnackHost>
          <Ripple />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
