import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pick, piecePhotos } from '@/lib/content-types';
import { findSeries, seriesMetadata } from '@/lib/portfolio-page';
import { SeriesPhotos } from '@/components/site/SeriesPhotos';
import { IconLeft } from '@/components/icons';
import { SiteFooter } from '@/components/site/SiteFooter';

type Params = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  return seriesMetadata(locale, slug);
}

/** A series from the selected work: its own page, with every photo whole. */
export default async function SeriesPage({ params }: Params) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const piece = await findSeries(slug);
  if (!piece) notFound();
  const photos = piecePhotos(piece);
  const t = await getTranslations('series');
  const title = pick(piece.title, locale);
  const intro = pick(piece.intro, locale);
  const meta = pick(piece.meta, locale);

  return (
    <>
      <main className="seriespage gut view-in">
        <header className="shead">
          <Link className="pill sm" href="/portfolio">
            <IconLeft />
            {t('back')}
          </Link>
          <h1>{title}</h1>
          {intro && <p className="sintro">{intro}</p>}
          <p className="small">{[meta, t('count', { count: photos.length })].filter(Boolean).join(' · ')}</p>
        </header>
        <SeriesPhotos photos={photos} title={title} label={t('photo')} />
      </main>
      <SiteFooter />
    </>
  );
}
