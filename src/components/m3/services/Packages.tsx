import { getTranslations } from 'next-intl/server';
import { inSentence } from '@/lib/coverage';
import { ownLines } from '@/lib/offer';
import { formatUsd, whatsappLink, type Lang } from '@/lib/pricing';
import { bi, type Service } from '@/lib/sales-types';
import { SymCheck, SymWhatsapp } from '../icons';

/** The packages of one service side by side, all with the same weight: what it costs on its colour, what it includes under it, and its own way to ask. */
export async function Packages({ list, group, tone, lang, phone, prices }: { list: Service[]; group: string; tone: string; lang: Lang; phone: string; prices: boolean }) {
  const [t, tu] = await Promise.all([getTranslations('services'), getTranslations('units')]);
  return (
    <ul className="c-packs" data-n={list.length}>
      {list.map((s) => {
        const name = bi(s.nameEs, s.nameEn, lang);
        const [lead, ...rest] = ownLines(s, lang);
        const unit = tu(s.unit);
        return (
          <li key={s.id} className={`c-pack ${tone} rise`}>
            <div className="m-card tone top">
              <h3 className="t-headline-s em">{name}</h3>
              {prices && (
                <p className="price">
                  {s.priceMode === 'from' && <span className="t-title-m">{t('from', { price: '' }).trim()} </span>}
                  <b>{formatUsd(s.priceCents)}</b>
                  {unit && <span className="t-title-m"> {unit}</span>}
                </p>
              )}
              {lead && <p className={prices ? 't-title-l lead' : 'lead alone em'}>{lead}</p>}
            </div>
            <div className="m-card under">
              {rest.length > 0 && (
                <ul className="has t-body-l">
                  {rest.map((l) => (
                    <li key={l}>
                      <SymCheck />
                      {l}
                    </li>
                  ))}
                </ul>
              )}
              <a className="m-btn m m-state" href={whatsappLink(phone, t('askText', { name, group: inSentence(group) }))} target="_blank" rel="noopener noreferrer">
                <SymWhatsapp />
                {t('ask', { name })}
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
