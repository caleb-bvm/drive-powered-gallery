import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { hasSeries, pick, type Img, type Piece } from '@/lib/content-types';
import { coverScale } from '@/lib/site-images';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';

/* Frame shape and share of the 12-column spread for .p1 to .p7 (site.css). */
const PIECES = [
  { ratio: 3 / 2, cols: 7 },
  { ratio: 4 / 5, cols: 4 },
  { ratio: 4 / 5, cols: 4 },
  { ratio: 3 / 2, cols: 7 },
  { ratio: 16 / 9, cols: 6 },
  { ratio: 4 / 3, cols: 6 },
  { ratio: 4 / 3, cols: 6 },
];

/** A 3:2 photo in a 4:5 frame is drawn wider than the frame; ask for a file that covers it. */
function pieceSizes(img: Img, i: number) {
  const { ratio, cols } = PIECES[i % PIECES.length];
  const k = coverScale(img, ratio);
  return `(max-width: 860px) ${Math.round(100 * k)}vw, ${Math.round((100 * cols * k) / 12)}vw`;
}

/** The selected work as an editorial spread; pieces with a series open their own page. */
export async function WorkSpread({ pieces }: { pieces: Piece[] }) {
  const locale = await getLocale();
  const t = await getTranslations('home');
  const p = (b: Parameters<typeof pick>[0]) => pick(b, locale);
  return (
    <div className="spread">
      {pieces.map((w, i) => {
        const inner = (
          <>
            <Develop className="frame">
              <SiteImage img={w.img} alt={p(w.title)} sizes={pieceSizes(w.img, i)} quality={80} />
            </Develop>
            <figcaption>
              <b>{p(w.title)}</b>
              <span>
                {p(w.meta)}
                {hasSeries(w) && <i className="more">{t('seeSeries')}</i>}
              </span>
            </figcaption>
          </>
        );
        return (
          <figure key={w.img.src + i} className={`piece p${(i % 7) + 1}${hasSeries(w) ? ' has' : ''}`}>
            {hasSeries(w) ? (
              <Link href={{ pathname: '/work/[slug]', params: { slug: w.slug } }} className="plink">
                {inner}
              </Link>
            ) : (
              inner
            )}
          </figure>
        );
      })}
    </div>
  );
}
