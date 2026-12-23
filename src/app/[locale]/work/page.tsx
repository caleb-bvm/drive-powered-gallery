import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { hasSeries, pick } from '@/lib/content-types';
import { visibleWall } from '@/lib/portfolio';
import { coveragePagePhotos } from '@/lib/page-photos';
import { PortfolioWall, type WallPhoto } from '@/components/site/PortfolioWall';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: t('workTitle'),
    alternates: { languages: { es: '/portafolio', en: '/en/work' } },
  };
}

/** The portfolio as one gallery: every photo on the site, each once, as set up in the Studio. */
export default async function WorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const c = await getContent();

  const photos: WallPhoto[] = visibleWall(c, coveragePagePhotos()).map((w) => ({
    img: w.img,
    title: pick(w.title, locale),
    meta: w.meta ? pick(w.meta, locale) : undefined,
  }));
  const series = c.work.pieces.filter(hasSeries).map((w) => ({ slug: w.slug, title: pick(w.title, locale) }));

  return (
    <main className="view-in wallpage">
      <PortfolioWall
        photos={photos}
        series={series}
        title={t('workTitle')}
        intro={pick(c.portfolio.intro, locale)}
        count={t('photoCount', { n: photos.length })}
        seriesLabel={t('seriesLabel')}
        openLabel={t('openPhoto')}
      />
      <SiteFooter />
    </main>
  );
}
