import type { Metadata } from 'next';
import { after } from 'next/server';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getAdmin } from '@/lib/admin';
import { getContent } from '@/lib/content';
import { markOpened, quoteByToken } from '@/lib/quotes';
import {
  formatDate,
  formatHours,
  formatUsd,
  isExpired,
  lineTotal,
  mergeParts,
  ON_CAMERA,
  partLabel,
  quoteTotals,
  scaleParts,
  shares,
  sumHours,
  whatsappLink,
  type Lang,
} from '@/lib/pricing';
import { bi, splitLines } from '@/lib/sales-types';
import { travelLinePlace } from '@/lib/travel';
import { AcceptQuote, PrintButton } from '@/components/site/QuoteActions';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; token: string }> }): Promise<Metadata> {
  const { locale, token } = await params;
  const q = await quoteByToken(token);
  const t = await getTranslations({ locale, namespace: 'quote' });
  return { title: q ? t('metaTitle', { number: q.number }) : t('fallbackTitle'), robots: { index: false, follow: false } };
}

/* The colours of the "where your money goes" bar, in order. */
const SHADES = ['#c9180e', '#141312', '#e4746a', '#8b8884', '#7d0f08', '#c4c1bb', '#f0aca5'];

export default async function QuotePage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const L: Lang = locale === 'en' ? 'en' : 'es';
  const q = await quoteByToken(token);
  if (!q) notFound();
  const [t, tu, ts, content, admin] = await Promise.all([getTranslations('quote'), getTranslations('units'), getTranslations('services'), getContent(), getAdmin()]);

  // Michael checking his own link doesn't count as the client opening it
  if (!admin) after(() => markOpened(q.id));

  const items = q.lines.filter((l) => l.kind === 'item');
  const discounts = q.lines.filter((l) => l.kind === 'discount');
  const totals = quoteTotals(q.lines, q.depositPercent);
  const allParts = mergeParts(items.map((l) => scaleParts(l.parts, l.qty)));
  const hours = sumHours(allParts);
  const onCamera = sumHours(allParts.filter((p) => ON_CAMERA.has(p.key)));
  const bar = shares(allParts);
  const expired = q.status !== 'accepted' && isExpired(q.validUntil);
  const canAccept = (q.status === 'sent' || q.status === 'draft') && !expired;
  const wa = whatsappLink(content.contact.phone, t('questionText', { number: q.number }));
  const h = (n: number) => formatHours(n, L);

  return (
    <main className="quote gut view-in">
      <header className="qhero">
        <p className="eyebrow">
          {t('eyebrow', { number: q.number })}
          {q.version > 1 && <> · {t('version', { n: q.version })}</>}
        </p>
        <h1>{q.title || t('fallbackTitle')}</h1>
        <p className="qmeta">
          {[q.client?.name && t('for', { name: q.client.name }), q.eventDate && formatDate(q.eventDate, L), q.place].filter(Boolean).join(' · ')}
        </p>
        {q.status === 'accepted' && <p className="qstate">{t('accepted')}</p>}
        {q.status === 'declined' && <p className="qstate">{t('declined')}</p>}
        {expired && q.validUntil && <p className="qstate">{t('expired', { date: formatDate(q.validUntil, L) })}</p>}
        {q.message && <p className="qmsg">{q.message}</p>}
      </header>

      {hours > 0 && (
        <section className="qwork">
          {onCamera > 0 && <h2>{t('seeMe', { onCamera: h(onCamera), total: h(hours) })}</h2>}
          <p className="lede">{t('seeMeLede')}</p>
          <h3>{t('moneyTitle')}</h3>
          <p className="small">{t('moneyLede')}</p>
          <div className="qbar" role="img" aria-label={bar.map((b) => `${partLabel(allParts.find((p) => p.key === b.key)!, L)} ${Math.round(b.share * 100)}%`).join(', ')}>
            {bar.map((b, i) => (
              <span key={b.key} style={{ flexGrow: b.share, background: SHADES[i % SHADES.length] }} />
            ))}
          </div>
          <ul className="qlegend">
            {allParts.map((p, i) => (
              <li key={p.key}>
                <i style={{ background: SHADES[i % SHADES.length] }} aria-hidden="true" />
                <span>{partLabel(p, L)}</span>
                <b>{Math.round((bar[i]?.share ?? 0) * 100)}%</b>
                <small>{t('hours', { h: h(p.hours) })}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="qitems">
        <h2>{t('items')}</h2>
        {items.map((l, i) => {
          const unit = tu(l.unit);
          const total = lineTotal(l);
          const inc = splitLines(bi(l.includesEs, l.includesEn, L));
          const desc = bi(l.descEs, l.descEn, L);
          const lh = sumHours(l.parts) * l.qty;
          return (
            <article key={i} className="qitem">
              <div className="qtop">
                <h3>{bi(l.nameEs, l.nameEn, L)}</h3>
                <div className="qprice">
                  <b>{total === 0 && travelLinePlace(l.serviceId) ? ts('travelFree') : formatUsd(total)}</b>
                  {(l.qty !== 1 || unit) && (
                    <small>
                      {l.qty !== 1 ? t('qty', { qty: l.qty, price: formatUsd(l.unitCents) }) : formatUsd(l.unitCents)}
                      {unit && ` ${unit}`}
                    </small>
                  )}
                </div>
              </div>
              {desc && <p className="qdesc">{desc}</p>}
              <div className="qcols">
                {inc.length > 0 && (
                  <div>
                    <h4>{t('includes')}</h4>
                    <ul className="qinc">
                      {inc.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {l.parts.length > 0 && (
                  <div>
                    <h4>{t('work')}</h4>
                    <table className="qhours">
                      <tbody>
                        {scaleParts(l.parts, l.qty).map((p) => (
                          <tr key={p.key}>
                            <td>{partLabel(p, L)}</td>
                            <td>{t('hours', { h: h(p.hours) })}</td>
                          </tr>
                        ))}
                        <tr className="sum">
                          <td>{t('workTotal')}</td>
                          <td>{t('hours', { h: h(lh) })}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              {l.notes.length > 0 && (
                <ul className="qwhy" aria-label={t('why')}>
                  {l.notes.map((n, k) => (
                    <li key={k}>
                      <b>{bi(n.titleEs, n.titleEn, L)}</b> {bi(n.textEs, n.textEn, L)}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </section>

      <section className="qtotals">
        <dl>
          {discounts.length > 0 && (
            <>
              <div>
                <dt>{t('subtotal')}</dt>
                <dd>{formatUsd(totals.subtotal)}</dd>
              </div>
              {discounts.map((d, i) => (
                <div key={i} className="qdisc">
                  <dt>
                    {bi(d.nameEs, d.nameEn, L)}
                    {bi(d.descEs, d.descEn, L) && <small>{bi(d.descEs, d.descEn, L)}</small>}
                  </dt>
                  <dd>−{formatUsd(-lineTotal(d))}</dd>
                </div>
              ))}
            </>
          )}
          <div className="big">
            <dt>{t('total')}</dt>
            <dd>{formatUsd(totals.total)}</dd>
          </div>
          {totals.deposit > 0 && (
            <div>
              <dt>{t('deposit', { pct: q.depositPercent })}</dt>
              <dd>{formatUsd(totals.deposit)}</dd>
            </div>
          )}
          {totals.deposit > 0 && (
            <div>
              <dt>{t('balance')}</dt>
              <dd>{formatUsd(totals.balance)}</dd>
            </div>
          )}
        </dl>
        <p className="small">
          {t('taxNote')} {q.validUntil && !expired && t('validUntil', { date: formatDate(q.validUntil, L) })}{' '}
          <Link href="/terms">{t('terms')}</Link>
        </p>
      </section>

      <section className="qacts">
        {canAccept && <AcceptQuote token={q.token} note={t('acceptNote', { pct: q.depositPercent })} />}
        <a className="pill" href={wa} target="_blank" rel="noopener noreferrer">
          {t('question')}
        </a>
        <PrintButton label={t('print')} />
      </section>
    </main>
  );
}
