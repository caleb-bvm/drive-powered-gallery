import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SymArrowBack, SymArrowForward } from '@/components/m3/icons';
import { BACK, FORWARD, Morph, Page } from '@/components/m3/Page';
import { Photos } from '@/components/m3/portfolio/Photos';
import { coverName, toneOf } from '@/components/m3/portfolio/series';
import { Footer } from '@/components/m3/site/Footer';
import { SiteImage } from '@/components/site/SiteImage';
import { getContent } from '@/lib/content';
import { hasSeries, pick, piecePhotos } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { findSeries, seriesMetadata } from '@/lib/portfolio-page';
import '@/components/m3/portfolio/portfolio.css';

type Params = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  return seriesMetadata(locale, slug);
}

/** A series: its cover, every photo of it, and the way on to the next one. */
export default async function SeriesPage({ params }: Params) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const piece = await findSeries(slug);
  if (!piece) notFound();
  const [t, tm, c] = await Promise.all([getTranslations('series'), getTranslations('m3.portfolio'), getContent()]);
  const photos = piecePhotos(piece);
  const title = pick(piece.title, locale);
  const intro = pick(piece.intro, locale);
  const meta = pick(piece.meta, locale);

  // after the last one comes the first
  const all = c.work.pieces.filter(hasSeries);
  const at = all.findIndex((p) => p.slug === slug);
  const to = (at + 1) % all.length;
  const next = all.length > 1 ? all[to] : null;

  const back = (
    <Link className="m-btn tonal m m-state" href="/portfolio" transitionTypes={BACK}>
      <SymArrowBack />
      {t('back')}
    </Link>
  );

  return (
    <Page>
      <Photos
        shots={photos.map((img) => ({ img, title }))}
        label={title}
        className={`p-cover ${toneOf(Math.max(0, at))}`}
        morph={coverName(slug)}
        words={
          <>
            {back}
            <div className="name">
              <h1 className="t-display-l em" style={{ '--word': Math.max(...title.split(/\s+/).map((w) => w.length)) } as React.CSSProperties}>
                {title}
              </h1>
              {intro && <p className="t-lede muted">{intro}</p>}
              <p className="tags t-label-l em">
                {meta && <span>{meta}</span>}
                <span>{t('count', { count: photos.length })}</span>
              </p>
            </div>
          </>
        }
      />
      <nav className="p-after" aria-label={tm('more')}>
        {next && (
          <Link className={`m-card tone ${toneOf(to)} p-next m-state`} href={{ pathname: '/portfolio/[slug]', params: { slug: next.slug } }} transitionTypes={FORWARD} style={{ '--r': ratioOf(next.img) } as React.CSSProperties}>
            <div className="text">
              <p className="t-title-l em">{tm('next')}</p>
              <h2 className="t-display-l em">{pick(next.title, locale)}</h2>
              <p className="t-body-l muted">{pick(next.meta, locale)}</p>
            </div>
            <span className="go m-icon filled l" aria-hidden="true">
              <SymArrowForward />
            </span>
            <Morph name={coverName(next.slug)}>
              <span className="ph">
                <SiteImage img={next.img} alt="" sizes={`(max-width: 839px) 92vw, ${Math.round(Math.min(52, 36 * ratioOf(next.img)))}vw`} quality={80} />
              </span>
            </Morph>
          </Link>
        )}
        {back}
      </nav>
      <Footer />
    </Page>
  );
}
