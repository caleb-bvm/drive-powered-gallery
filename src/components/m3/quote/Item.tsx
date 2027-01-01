import { useTranslations } from 'next-intl';
import { formatHours, formatUsd, lineTotal, partLabel, scaleParts, sumHours, type Lang } from '@/lib/pricing';
import { bi, splitLines, type QuoteLine } from '@/lib/sales-types';
import { travelLinePlace } from '@/lib/travel';
import { SymCheck } from '../icons';

/** One line of the quote: its price, what it includes, the hours behind it and why it costs that. */
export function Item({ line: l, lang, half }: { line: QuoteLine; lang: Lang; /** Beside another like it where the screen is very wide. */ half?: boolean }) {
  const t = useTranslations('quote');
  const tu = useTranslations('units');
  const ts = useTranslations('services');
  const unit = tu(l.unit);
  const total = lineTotal(l);
  const includes = splitLines(bi(l.includesEs, l.includesEn, lang));
  const desc = bi(l.descEs, l.descEn, lang);
  const hours = (n: number) => t('hours', { h: formatHours(n, lang) });
  return (
    <article className="m-card q-item" data-half={half || undefined}>
      <header>
        <div>
          <h3 className="t-headline-m em">{bi(l.nameEs, l.nameEn, lang)}</h3>
          {desc && <p className="muted desc">{desc}</p>}
        </div>
        <p className="price">
          <b className="t-headline-m em">{total === 0 && travelLinePlace(l.serviceId) ? ts('travelFree') : formatUsd(total)}</b>
          {(l.qty !== 1 || unit) && (
            <small>
              {l.qty !== 1 ? t('qty', { qty: l.qty, price: formatUsd(l.unitCents) }) : formatUsd(l.unitCents)}
              {unit && ` ${unit}`}
            </small>
          )}
        </p>
      </header>
      {(includes.length > 0 || l.parts.length > 0 || l.notes.length > 0) && (
        <div className="cols">
          {includes.length > 0 && (
            <div>
              <h4 className="t-title-m em">{t('includes')}</h4>
              <ul className="inc">
                {includes.map((x) => (
                  <li key={x}>
                    <SymCheck />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {l.parts.length > 0 && (
            <div>
              <h4 className="t-title-m em">{t('work')}</h4>
              <table>
                <tbody>
                  {scaleParts(l.parts, l.qty).map((p) => (
                    <tr key={p.key}>
                      <td>{partLabel(p, lang)}</td>
                      <td>{hours(p.hours)}</td>
                    </tr>
                  ))}
                  <tr className="sum">
                    <td>{t('workTotal')}</td>
                    <td>{hours(sumHours(l.parts) * l.qty)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {l.notes.length > 0 && (
            <div className="whys">
              <h4 className="t-title-m em">{t('why')}</h4>
              <ul className="why">
                {l.notes.map((n, k) => (
                  <li key={k}>
                    <b>{bi(n.titleEs, n.titleEn, lang)}</b> {bi(n.textEs, n.textEn, lang)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
