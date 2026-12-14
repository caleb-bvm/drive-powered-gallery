import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { hasSeries, pick } from '@/lib/content-types';
import { COVERAGES, coverageSlug } from '@/lib/coverage';
import { COVERAGE_PHOTOS } from '@/lib/photos';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { MorePhotos, type MorePhoto } from '@/components/site/MorePhotos';
import { WorkSpread } from '@/components/site/WorkSpread';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: t('workTitle'),
    alternates: { languages: { es: '/portafolio', en: '/en/work' } },
  };
}

/** Every piece of the selected work, then every other photo on the site, a few at a time. */
export default async function WorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const c = await getContent();
  const intro = pick(c.work.intro, locale);
  const lang = locale === 'en' ? 'en' : 'es';
  const ts = await getTranslations('services');
  // Series photos first, then the coverage photos, then the cover slides; each photo once.
  const seen = new Set(c.work.pieces.map((w) => w.img.src));
  const more: MorePhoto[] = [];
  const add = (p: MorePhoto) => {
    if (seen.has(p.img.src)) return;
    seen.add(p.img.src);
    more.push(p);
  };
  for (const w of c.work.pieces)
    if (hasSeries(w)) for (const img of w.photos) add({ img, alt: pick(w.title, locale), href: { pathname: '/work/[slug]', params: { slug: w.slug } } });
  for (const cov of COVERAGES) {
    const ph = COVERAGE_PHOTOS[cov.id];
    const g = SERVICE_GROUPS.find((x) => x.id === cov.id);
    const name = g ? g[lang] : cov.id;
    [ph.wide, ph.card, ...ph.more].forEach((img, i) => img && add({ img, alt: ts('photoAlt', { group: name, n: i + 1 }), href: { pathname: '/services/[coverage]', params: { coverage: coverageSlug(cov.id, lang) } } }));
  }
  for (const sl of c.hero.slides) add({ img: sl.img, alt: pick(sl.caption, locale) });
  return (
    <main className="view-in">
      <section className="gut pagetop" id="series">
        <div className="sechead">
          <h1>{t('workTitle')}</h1>
          {intro && <p>{intro}</p>}
        </div>
        <WorkSpread pieces={c.work.pieces} />
      </section>
      {more.length > 0 && (
        <section className="gut sec morephotos" id="mas" aria-labelledby="mas-title">
          <h2 id="mas-title">{t('moreTitle')}</h2>
          <MorePhotos photos={more} more={t('seeMore')} label={t('moreTitle')} />
        </section>
      )}
      <SiteFooter />
    </main>
  );
}
