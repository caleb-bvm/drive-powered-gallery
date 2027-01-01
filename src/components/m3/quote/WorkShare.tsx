import { useTranslations } from 'next-intl';
import { formatHours, ON_CAMERA, partLabel, shares, sumHours, type HoursPart, type Lang } from '@/lib/pricing';

/** The hours the client sees him and the ones they don't, and what each kind of work takes of the whole. */
export function WorkShare({ parts, lang }: { parts: HoursPart[]; lang: Lang }) {
  const t = useTranslations('quote');
  const hours = sumHours(parts);
  if (hours <= 0) return null;
  const onCamera = sumHours(parts.filter((p) => ON_CAMERA.has(p.key)));
  const h = (n: number) => formatHours(n, lang);
  const of = new Map(shares(parts).map((s) => [s.key, s.share]));
  const rows = parts.map((p) => ({ key: p.key, label: partLabel(p, lang), hours: p.hours, share: of.get(p.key) ?? 0 }));
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <section className="q-work">
      <div className="m-card tertiary seen">
        {onCamera > 0 && <h2 className="t-display-s em">{t('seeMe', { onCamera: h(onCamera), total: h(hours) })}</h2>}
        <p className="t-lede">{t('seeMeLede')}</p>
      </div>
      <div className="m-card money">
        <h3 className="t-headline-s em">{t('moneyTitle')}</h3>
        <p className="muted">{t('moneyLede')}</p>
        <div className="bar" role="img" aria-label={rows.map((r) => `${r.label} ${pct(r.share)}`).join(', ')}>
          {rows.map((r, i) => (
            <span key={r.key} data-c={i} style={{ flexGrow: r.share }} />
          ))}
        </div>
        <ul>
          {rows.map((r, i) => (
            <li key={r.key}>
              <i data-c={i} aria-hidden="true" />
              <span>
                {r.label}
                <small>{t('hours', { h: h(r.hours) })}</small>
              </span>
              <b className="t-title-l em">{pct(r.share)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
