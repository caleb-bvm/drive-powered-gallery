import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Page } from '@/components/m3/Page';
import { Photos } from '@/components/m3/portfolio/Photos';
import { SeriesCards } from '@/components/m3/portfolio/SeriesCards';
import { Footer } from '@/components/m3/site/Footer';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { visibleWall } from '@/lib/portfolio';
import { portfolioMetadata } from '@/lib/portfolio-page';
import '@/components/m3/portfolio/portfolio.css';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return portfolioMetadata(locale);
}

/** The portfolio: the first photo chosen in the Studio opens it, then the series, then the rest in their order. */
export default async function PortfolioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, c] = await Promise.all([getTranslations('home'), getContent()]);
  const shots = visibleWall(c).map((w) => ({ img: w.img, title: pick(w.title, locale), meta: w.meta && pick(w.meta, locale) }));
  const intro = pick(c.portfolio.intro, locale);
  // "24 fotografías": the number large and the word under it
  const [n, ...word] = t('photoCount', { n: shots.length }).split(' ');

  return (
    <Page>
      <Photos
        shots={shots}
        label={t('workTitle')}
        className="p-open"
        named
        words={
          <>
            <h1 className="t-hero">{t('workTitle')}</h1>
            {intro && <p className="t-lede muted">{intro}</p>}
            {shots.length > 0 && (
              <p className="badge">
                <b className="t-display-m em">{n}</b> <span className="t-label-l em">{word.join(' ')}</span>
              </p>
            )}
          </>
        }
        middle={<SeriesCards pieces={c.work.pieces} locale={locale} />}
      />
      <Footer />
    </Page>
  );
}
