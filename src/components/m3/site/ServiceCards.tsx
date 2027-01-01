import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Img } from '@/lib/content-types';
import type { CoverageId } from '@/lib/coverage';
import { cheapest, coverageHref, coverageLine, coverages, groupName } from '@/lib/offer';
import { formatUsd, type Lang } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { SiteImage } from '@/components/site/SiteImage';
import { SymArrowForward } from '../icons';
import { FORWARD, Morph } from '../Page';
import { shapeVar } from '../shape';
import { SIGNATURE } from '../signature';

/** The services, each a door in its own colour, all of the same weight, with its own shape: a photo in it when there is one, its icon when not. */
export async function ServiceCards({ services, lang, prices, launchLabel, photos, skip, heading: H = 'h3' }: { services: Service[]; lang: Lang; prices: boolean; launchLabel: boolean; photos: Partial<Record<CoverageId, Img>>; /** The one being read, on its own page. */ skip?: CoverageId; heading?: 'h2' | 'h3' }) {
  const t = await getTranslations('services');
  const list = await Promise.all(
    coverages(services)
      .filter((c) => c.id !== skip)
      .map(async (c) => ({ ...c, line: await coverageLine(c.id, c.list, lang) })),
  );
  return (
    <ul className="sv-cards" data-n={list.length}>
      {list.map((c) => {
        const { shape, to, tone, icon: Icon } = SIGNATURE[c.id];
        const photo = photos[c.id];
        return (
          <li key={c.id} className="rise">
            <Link className={`m-card tone ${tone} sv-card m-state`} href={coverageHref(c.id)} transitionTypes={FORWARD} style={{ '--shape': shapeVar(shape), '--to': shapeVar(to) } as React.CSSProperties}>
              <span className="text">
                <H className="t-display-s em">{groupName(c.id, lang)}</H>
                <span className="t-body-l muted">{c.line}</span>
                {prices && (
                  <span className="price">
                    <span className="t-label-l">{t('from', { price: '' }).trim()}</span> <b className="t-headline-m em">{formatUsd(cheapest(c.list).priceCents)}</b>
                    {launchLabel && <span className="t-label-m launch">{t('launch')}</span>}
                  </span>
                )}
              </span>
              <span className="go m-icon filled m" aria-hidden="true">
                <SymArrowForward />
              </span>
              <Morph name={`service-${c.id}`}>
                <span className={photo ? 'm-shape' : 'm-shape bare'}>{photo ? <SiteImage img={photo} alt="" sizes="(max-width: 839px) 40vw, 24vw" quality={80} /> : <Icon fill />}</span>
              </Morph>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
