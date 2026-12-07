import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { getCosts, listServices } from '@/lib/catalog';
import { Services } from '@/components/site/Services';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'services' });
  return { title: t('title'), alternates: { languages: { es: '/servicios', en: '/en/services' } } };
}

/** The full price list. The main page shows a short summary that links here. */
export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [c, services, costs] = await Promise.all([getContent(), listServices({ publicOnly: true }), getCosts()]);
  if (!services.length) notFound();
  return (
    <main>
      <Services services={services} lang={locale === 'en' ? 'en' : 'es'} phone={c.contact.phone} launchLabel={costs.launchLabel} />
    </main>
  );
}
