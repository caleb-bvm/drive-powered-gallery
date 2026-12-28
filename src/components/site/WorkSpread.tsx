import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { hasSeries, pick, type Piece } from '@/lib/content-types';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';
import { PhotoRows, ratioVar } from './PhotoRows';

/** The selected work in rows of whole photos; pieces with a series open their own page. */
export async function WorkSpread({ pieces }: { pieces: Piece[] }) {
  const locale = await getLocale();
  const t = await getTranslations('home');
  const p = (b: Parameters<typeof pick>[0]) => pick(b, locale);
  return (
    <PhotoRows photos={pieces.map((w) => w.img)}>
      {(img, i, sizes) => {
        const w = pieces[i];
        const inner = (
          <>
            <Develop className="frame">
              <SiteImage img={img} alt={p(w.title)} sizes={sizes} quality={80} />
            </Develop>
            <figcaption>
              <b>{p(w.title)}</b>
              <span>{p(w.meta)}</span>
            </figcaption>
            {hasSeries(w) && <span className="pill sm">{t('seeSeries')}</span>}
          </>
        );
        return (
          <figure key={img.src + i} className="piece" style={ratioVar(img)}>
            {hasSeries(w) ? (
              <Link href={{ pathname: '/portfolio/[slug]', params: { slug: w.slug } }} className="plink">
                {inner}
              </Link>
            ) : (
              inner
            )}
          </figure>
        );
      }}
    </PhotoRows>
  );
}
