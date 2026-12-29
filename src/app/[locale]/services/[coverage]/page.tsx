import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { servicePhotos } from '@/lib/content-types';
import { getCosts, listNotes, listServices } from '@/lib/catalog';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { coverageFromSlug, inSentence } from '@/lib/coverage';
import { CoverageDetail } from '@/components/site/Services';
import { SiteFooter } from '@/components/site/SiteFooter';

type Params = { params: Promise<{ locale: string; coverage: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, coverage } = await params;
  const c = coverageFromSlug(coverage);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: 'services' });
  const g = SERVICE_GROUPS.find((x) => x.id === c.id)!;
  return {
    title: locale === 'en' ? g.en : g.es,
    description: t('coverageTitle', {
      group: inSentence(locale === 'en' ? g.en : g.es),
    }),
    alternates: {
      languages: { es: `/services/${c.slug}`, en: `/en/services/${c.slug}` },
    },
  };
}

/** One coverage (weddings, XV, events) with its packages. */
export default async function CoveragePage({ params }: Params) {
  const { locale, coverage } = await params;
  setRequestLocale(locale);
  const lang = locale === 'en' ? 'en' : 'es';
  const c = coverageFromSlug(coverage);
  if (!c) notFound();
  const [content, services, notes, costs] = await Promise.all([getContent(), listServices({ publicOnly: true }), listNotes(), getCosts()]);
  if (!services.some((s) => s.group === c.id)) notFound();
  return (
    <main>
      <CoverageDetail id={c.id} photos={servicePhotos(content, c.id)} services={services} notes={notes} lang={lang} phone={content.contact.phone} launchLabel={costs.launchLabel} prices={!content.servicesOff?.prices} />
      <SiteFooter />
    </main>
  );
}
