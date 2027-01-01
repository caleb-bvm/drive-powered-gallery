import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { servicePhotos } from '@/lib/content-types';
import { getCosts, listNotes, listServices } from '@/lib/catalog';
import { coverageFromSlug } from '@/lib/coverage';
import { coverageMeta } from '@/lib/reading-meta';
import { CoverageDetail } from '@/components/site/Services';
import { SiteFooter } from '@/components/site/SiteFooter';

type Params = { params: Promise<{ locale: string; coverage: string }> };

export const generateMetadata = coverageMeta;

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
