import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatUsd, whatsappLink, type Lang } from '@/lib/pricing';
import { bi, splitLines, type Service } from '@/lib/sales-types';

type Props = { services: Service[]; lang: Lang; phone: string; launchLabel: boolean };

const grouped = (services: Service[]) =>
  SERVICE_GROUPS.map((g) => ({ g, list: services.filter((s) => s.group === g.id) })).filter((x) => x.list.length);

/** The main page keeps it short: each group with its lowest price and what it offers; the full list lives on /servicios. */
export async function ServicesSummary({ services, lang, phone, launchLabel }: Props) {
  if (!services.length) return null;
  const t = await getTranslations('services');
  const tu = await getTranslations('units');
  const names = new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' });
  return (
    <section className="sec gut svcs" id="services">
      <div className="sechead">
        <h2>{t('title')}</h2>
        <p>{t('lede')}</p>
      </div>
      <ul className="svsum">
        {grouped(services).map(({ g, list }) => {
          // the cheapest line sets the "desde" price, and keeps its unit ("al mes", "c/u")
          const cheapest = list.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
          const unit = tu(cheapest.unit);
          return (
            <li key={g.id}>
              <h3>{lang === 'en' ? g.en : g.es}</h3>
              <span className="svprice">
                {t('from', { price: formatUsd(cheapest.priceCents) })}
                {unit && <small> {unit}</small>}
                {launchLabel && <em>{t('launch')}</em>}
              </span>
              <p>{names.format(list.map((s) => bi(s.nameEs, s.nameEn, lang)))}</p>
            </li>
          );
        })}
      </ul>
      <div className="svcta">
        <a className="pill solid" href={whatsappLink(phone, t('ctaText'))} target="_blank" rel="noopener noreferrer">
          {t('cta')}
        </a>
        <Link className="pill" href="/services">
          {t('allPrices')}
        </Link>
      </div>
    </section>
  );
}

/** Every public service with its price (the /servicios page). Full detail lives in the quote. */
export async function Services({ services, lang, phone, launchLabel }: Props) {
  if (!services.length) return null;
  const t = await getTranslations('services');
  const tu = await getTranslations('units');
  const groups = grouped(services);
  return (
    <section className="gut svcs svpage view-in">
      <div className="sechead">
        <h1>{t('title')}</h1>
        <p>{t('lede')}</p>
      </div>
      <section className="svincl" aria-labelledby="svincl-title">
        <h2 id="svincl-title">{t('includesTitle')}</h2>
        <ul>
          {(['photos', 'gallery', 'travel', 'deposit'] as const).map((k) => (
            <li key={k}>{t(`includes.${k}`)}</li>
          ))}
        </ul>
      </section>
      <div className="svgrid">
        {groups.map(({ g, list }) => {
          const min = Math.min(...list.map((s) => s.priceCents));
          return (
            <div key={g.id} className="svgroup">
              <div className="svhead">
                <h2>{lang === 'en' ? g.en : g.es}</h2>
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
