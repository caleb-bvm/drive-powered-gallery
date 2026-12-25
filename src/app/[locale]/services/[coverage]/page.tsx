import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { getCosts, getTravel, listNotes, listServices } from '@/lib/catalog';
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
      languages: { es: `/servicios/${c.es}`, en: `/en/services/${c.en}` },
    },
  };
}

/** One coverage (weddings, XV, events) with its packages. */
export default async function CoveragePage({ params }: Params) {
  const { locale, coverage } = await params;
  setRequestLocale(locale);
  const lang = locale === 'en' ? 'en' : 'es';
  const c = coverageFromSlug(coverage);
  // each language has its own slug (/servicios/bodas, /en/services/weddings)
  if (!c || c[lang] !== coverage) notFound();
  const [content, services, notes, costs, travel] = await Promise.all([getContent(), listServices({ publicOnly: true }), listNotes(), getCosts(), getTravel()]);
  if (!services.some((s) => s.group === c.id)) notFound();
  return (
    <main>
      <CoverageDetail id={c.id} services={services} notes={notes} lang={lang} phone={content.contact.phone} launchLabel={costs.launchLabel} travel={travel} />
      <SiteFooter />
    </main>
  );
}
