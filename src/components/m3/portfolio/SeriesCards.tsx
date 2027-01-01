import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { hasSeries, pick, piecePhotos, type Piece } from '@/lib/content-types';
import { ratioOf } from '@/lib/photo-rows';
import { SiteImage } from '@/components/site/SiteImage';
import { SymArrowForward } from '../icons';
import { FORWARD, Morph } from '../Page';
import { place } from './rhythm';
import { cardRows, coverName, toneOf } from './series';

/** The series: a card each, in its own colour and as wide as its cover asks for. The cover becomes the one of its page. */
export async function SeriesCards({ pieces, locale }: { pieces: Piece[]; locale: string }) {
  const list = pieces.filter(hasSeries);
  if (!list.length) return null;
  const [t, ts] = await Promise.all([getTranslations('home'), getTranslations('series')]);
  const ratios = list.map((w) => ratioOf(w.img));
  const [medium, wide, ultra] = [1.8, 3, 3.6].map((sum) => cardRows(ratios, sum));
  return (
    <section className="p-series" aria-labelledby="p-series">
      <h2 className="t-display-m em" id="p-series">
        {t('seriesLabel')}
      </h2>
      <ul data-n={list.length} style={{ '--widest': Math.max(...ratios) } as React.CSSProperties}>
        {list.map((w, i) => (
          <li key={w.slug} style={{ '--r': ratios[i], ...place('b', medium[i]), ...place('c', wide[i]), ...place('d', ultra[i]) } as React.CSSProperties}>
            <Link className={`m-card tone ${toneOf(i)} p-card m-state`} href={{ pathname: '/portfolio/[slug]', params: { slug: w.slug } }} transitionTypes={FORWARD} draggable={false}>
              <Morph name={coverName(w.slug)}>
                <span className="ph">
                  <SiteImage img={w.img} alt="" sizes={`(max-width: 599px) ${Math.round(Math.min(92, 94 * ratios[i]))}vw, (max-width: 1199px) ${Math.ceil(medium[i].part * 92)}vw, (max-width: 1799px) ${Math.ceil(wide[i].part * 90)}vw, ${Math.ceil(ultra[i].part * 88)}vw`} quality={80} />
                </span>
              </Morph>
              <h3 className="t-headline-s em">{pick(w.title, locale)}</h3>
              <p className="t-body-l muted">{[pick(w.meta, locale), ts('count', { count: piecePhotos(w).length }).replace(' ', '\u00a0')].filter(Boolean).join('\u00a0· ')}</p>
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
