import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatUsd, whatsappLink, type Lang } from '@/lib/pricing';
import { bi, splitLines, type Service } from '@/lib/sales-types';

/** Public prices on the main page: "from $X" per group, each package with its price. Full detail lives in the quote. */
export async function Services({ services, lang, phone, launchLabel }: { services: Service[]; lang: Lang; phone: string; launchLabel: boolean }) {
  if (!services.length) return null;
  const t = await getTranslations('services');
  const tu = await getTranslations('units');
  const groups = SERVICE_GROUPS.map((g) => ({ g, list: services.filter((s) => s.group === g.id) })).filter((x) => x.list.length);
  return (
    <section className="sec gut svcs" id="services">
      <div className="sechead">
        <h2>{t('title')}</h2>
        <p>{t('lede')}</p>
      </div>
      <div className="svgrid">
        {groups.map(({ g, list }) => {
          const min = Math.min(...list.map((s) => s.priceCents));
          return (
            <div key={g.id} className="svgroup">
              <div className="svhead">
                <h3>{lang === 'en' ? g.en : g.es}</h3>
                <span>
                  {t('from', { price: formatUsd(min) })}
                  {launchLabel && <em>{t('launch')}</em>}
                </span>
              </div>
              <ul>
                {list.map((s) => {
                  const unit = tu(s.unit);
                  const first = splitLines(bi(s.includesEs, s.includesEn, lang))[0] ?? bi(s.descEs, s.descEn, lang);
                  return (
                    <li key={s.id}>
                      <div>
                        <b>{bi(s.nameEs, s.nameEn, lang)}</b>
                        {s.popular && <em className="pop">{t('popular')}</em>}
                        {first && <small>{first}</small>}
                      </div>
                      <span className="svprice">
                        {s.priceMode === 'from' ? t('from', { price: formatUsd(s.priceCents) }) : formatUsd(s.priceCents)}
                        {unit && <small> {unit}</small>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="small svnote">{t('photos')}</p>
      <div className="svcta">
        <a className="pill solid" href={whatsappLink(phone, t('ctaText'))} target="_blank" rel="noopener noreferrer">
          {t('cta')}
        </a>
        <Link className="pill quiet" href="/terms">
          {t('terms')}
        </Link>
      </div>
    </section>
  );
}
