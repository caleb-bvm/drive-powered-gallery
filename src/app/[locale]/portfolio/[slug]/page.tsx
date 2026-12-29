import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { hasSeries, pick, piecePhotos } from '@/lib/content-types';
import { SeriesPhotos } from '@/components/site/SeriesPhotos';
import { IconLeft } from '@/components/icons';
import { SiteFooter } from '@/components/site/SiteFooter';

type Params = { params: Promise<{ locale: string; slug: string }> };

async function findSeries(slug: string) {
  const c = await getContent();
  const piece = c.work.pieces.find((p) => hasSeries(p) && p.slug === slug);
  return piece && hasSeries(piece) ? { piece, phone: c.contact.phone } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  const found = await findSeries(slug);
  if (!found) return {};
  const { piece } = found;
  return {
    title: pick(piece.title, locale),
    description: pick(piece.intro, locale) || pick(piece.meta, locale),
    alternates: { languages: { es: `/portfolio/${slug}`, en: `/en/portfolio/${slug}` } },
  };
}

/** A series from the selected work: its own page, with every photo whole. */
export default async function SeriesPage({ params }: Params) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const found = await findSeries(slug);
  if (!found) notFound();
  const { piece } = found;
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
