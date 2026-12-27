import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getCosts, listServices } from '@/lib/catalog';
import { ServicesIndex } from '@/components/site/Services';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'services' });
  return {
    title: t('title'),
    alternates: { languages: { es: '/servicios', en: '/en/services' } },
  };
}

/** A door to each coverage, then what every one includes. */
export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [services, costs] = await Promise.all([listServices({ publicOnly: true }), getCosts()]);
  if (!services.length) notFound();
  return (
    <main>
      <ServicesIndex services={services} lang={locale === 'en' ? 'en' : 'es'} launchLabel={costs.launchLabel} />
      <SiteFooter />
    </main>
  );
}
