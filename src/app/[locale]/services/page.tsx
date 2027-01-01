import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { getCosts, listServices } from '@/lib/catalog';
import { servicesMeta } from '@/lib/reading-meta';
import { ServicesIndex } from '@/components/site/Services';
import { SiteFooter } from '@/components/site/SiteFooter';

export const generateMetadata = servicesMeta;

/** A door to each coverage, then what every one includes. */
export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [content, services, costs] = await Promise.all([getContent(), listServices({ publicOnly: true }), getCosts()]);
  if (!services.length) notFound();
  return (
    <main>
      <ServicesIndex content={content} services={services} lang={locale === 'en' ? 'en' : 'es'} launchLabel={costs.launchLabel} />
      <SiteFooter />
    </main>
  );
}
