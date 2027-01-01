import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { hasSeries, pick, piecePhotos, type Piece } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { SiteImage } from '@/components/site/SiteImage';
import { SymArrowForward } from '../icons';
import { FORWARD, Morph } from '../Page';
import { coverName, spans, toneOf } from './series';

/** The series: a card each, in its own colour, whose photo becomes the cover of its page. */
export async function SeriesCards({ pieces, locale }: { pieces: Piece[]; locale: string }) {
  const list = pieces.filter(hasSeries);
  if (!list.length) return null;
  const [t, ts] = await Promise.all([getTranslations('home'), getTranslations('series')]);
  const of = spans(list.length);
  return (
    <section className="p-series" aria-labelledby="p-series">
      <h2 className="t-display-m em" id="p-series">
        {t('seriesLabel')}
      </h2>
      <ul data-n={list.length}>
        {list.map((w, i) => (
          <li key={w.slug} style={{ '--span': of[i] } as React.CSSProperties}>
            <Link className={`m-card ${toneOf(i)} p-card m-state`} href={{ pathname: '/portfolio/[slug]', params: { slug: w.slug } }} transitionTypes={FORWARD} draggable={false}>
              <Morph name={coverName(w.slug)}>
                <span className="ph">
                  <SiteImage img={w.img} alt="" sizes={`(max-width: 599px) 84vw, ${Math.round((of[i] / 6) * 94 * Math.max(1, ratioOf(w.img) / 1.5))}vw`} quality={80} />
                </span>
              </Morph>
              <div className="text">
                <h3 className="t-headline-s em">{pick(w.title, locale)}</h3>
                <p className="t-body-l muted">{[pick(w.meta, locale), ts('count', { count: piecePhotos(w).length }).replace(' ', '\u00a0')].filter(Boolean).join('\u00a0· ')}</p>
              </div>
              <span className="go m-icon filled m" aria-hidden="true">
                <SymArrowForward />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
