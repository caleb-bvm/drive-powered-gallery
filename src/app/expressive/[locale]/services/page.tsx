import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Page } from '@/components/m3/Page';
import { Ask } from '@/components/m3/services/Ask';
import { Included } from '@/components/m3/services/Included';
import { Footer } from '@/components/m3/site/Footer';
import { ServiceCards } from '@/components/m3/site/ServiceCards';
import { getCosts, listServices } from '@/lib/catalog';
import { getContent } from '@/lib/content';
import { doorPhotos } from '@/lib/content-types';
import { coverages } from '@/lib/offer';
import { servicesMeta } from '@/lib/reading-meta';
import '@/components/m3/services/services.css';

export const generateMetadata = servicesMeta;

/** A door to each service, then what all of them include. */
export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, content, services, costs] = await Promise.all([getTranslations('services'), getContent(), listServices({ publicOnly: true }), getCosts()]);
  if (!services.length) notFound();
  const prices = !content.servicesOff?.prices;
  const photos = doorPhotos(
    content,
    coverages(services).map((c) => c.id),
  );
  return (
    <Page>
      <section className="c-open">
        <div className="m3-head">
          <h1 className="t-hero">{t(prices ? 'title' : 'titlePlain')}</h1>
          <Ask contact={content.contact} text={t('ctaText')} label={t('cta')} />
        </div>
        <ServiceCards services={services} lang={locale === 'en' ? 'en' : 'es'} prices={prices} launchLabel={costs.launchLabel} photos={photos} heading="h2" />
      </section>
      <Included />
      <Footer />
    </Page>
  );
}
