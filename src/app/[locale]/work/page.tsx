import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { hasSeries, pick } from '@/lib/content-types';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES } from '@/lib/coverage';
import { COVERAGE_PHOTOS } from '@/lib/photos';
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

/** The portfolio as one gallery: every photo on the site, each once. */
export default async function WorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const c = await getContent();
  const lang = locale === 'en' ? 'en' : 'es';

  // The selected work and its series first, then the coverage photos, then the cover slides.
  const seen = new Set<string>();
  const photos: WallPhoto[] = [];
  const add = (p: WallPhoto) => {
    if (seen.has(p.img.src)) return;
    seen.add(p.img.src);
    photos.push(p);
  };
  for (const w of c.work.pieces) {
    const title = pick(w.title, locale);
    const meta = pick(w.meta, locale);
    add({ img: w.img, title, meta });
    if (hasSeries(w)) for (const img of w.photos) add({ img, title, meta });
  }
  for (const cov of COVERAGES) {
    const ph = COVERAGE_PHOTOS[cov.id];
    const g = SERVICE_GROUPS.find((x) => x.id === cov.id);
    for (const img of [ph.wide, ph.card, ...ph.more]) if (img) add({ img, title: g ? g[lang] : cov.id });
  }
  for (const sl of c.hero.slides) add({ img: sl.img, title: pick(sl.caption, locale) });

  const series = c.work.pieces.filter(hasSeries).map((w) => ({ slug: w.slug, title: pick(w.title, locale) }));

  return (
    <main className="view-in wallpage">
      <PortfolioWall
        photos={photos}
        series={series}
        title={t('workTitle')}
        intro={pick(c.work.intro, locale)}
        count={t('photoCount', { n: photos.length })}
        seriesLabel={t('seriesLabel')}
        openLabel={t('openPhoto')}
      />
      <SiteFooter />
    </main>
  );
}
