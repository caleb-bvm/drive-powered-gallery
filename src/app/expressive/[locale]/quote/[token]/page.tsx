import { notFound } from 'next/navigation';
import { after } from 'next/server';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SymCalendarMonth, SymCheck, SymHourglassTop, SymLocationOn, SymLock, SymPerson, SymWhatsapp } from '@/components/m3/icons';
import { FORWARD, Page } from '@/components/m3/Page';
import { Accept, PrintButton } from '@/components/m3/quote/Accept';
import { Item } from '@/components/m3/quote/Item';
import { WorkShare } from '@/components/m3/quote/WorkShare';
import { getAdmin } from '@/lib/admin';
import { getContent } from '@/lib/content';
import { formatDate, formatUsd, isExpired, lineTotal, mergeParts, quoteTotals, scaleParts, whatsappLink, type Lang } from '@/lib/pricing';
import { quoteMeta } from '@/lib/private-meta';
import { markOpened, quoteByToken } from '@/lib/quotes';
import { bi, type QuoteLine } from '@/lib/sales-types';
import '@/components/m3/quote/quote.css';

export const generateMetadata = quoteMeta;

/** Lines with little to say go in pairs on very wide screens; with another that has hours too, or that hasn't either. */
function pairs(lines: QuoteLine[]): Set<number> {
  const half = new Set<number>();
  const short = (l?: QuoteLine) => !!l && l.notes.length === 0;
  for (let i = 0; i < lines.length - 1; i++) {
    if (!short(lines[i]) || !short(lines[i + 1]) || lines[i].parts.length > 0 !== lines[i + 1].parts.length > 0) continue;
    half.add(i).add(++i);
  }
  return half;
}

/** The quote of a client, from their private link: what they get, the work behind it, and the total with what to do about it always at hand. */
export default async function QuotePage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const L: Lang = locale === 'en' ? 'en' : 'es';
  const q = await quoteByToken(token);
  if (!q) notFound();
  const [t, tk, content, admin] = await Promise.all([getTranslations('quote'), getTranslations('m3.quote'), getContent(), getAdmin()]);

  // Caleb checking his own link doesn't count as the client opening it
  if (!admin) after(() => markOpened(q.id));

  const items = q.lines.filter((l) => l.kind === 'item');
  const discounts = q.lines.filter((l) => l.kind === 'discount');
  const totals = quoteTotals(q.lines, q.depositPercent);
  const parts = mergeParts(items.map((l) => scaleParts(l.parts, l.qty)));
  const expired = q.status !== 'accepted' && isExpired(q.validUntil);
  const canAccept = (q.status === 'sent' || q.status === 'draft') && !expired;

  const half = pairs(items);
  const wa = whatsappLink(content.contact.phone, t('questionText', { number: q.number }));

  const facts = [
    q.client?.name && { icon: <SymPerson />, text: t('for', { name: q.client.name }) },
    q.eventDate && { icon: <SymCalendarMonth />, text: formatDate(q.eventDate, L) },
    q.place && { icon: <SymLocationOn />, text: q.place },
  ].filter((f) => !!f);
  const states = [
    q.status === 'accepted' && { k: 'accepted', icon: <SymCheck />, text: t('accepted') },
    q.status === 'declined' && { k: 'declined', icon: <SymLock fill />, text: t('declined') },
    expired && q.validUntil && { k: 'expired', icon: <SymHourglassTop fill />, text: t('expired', { date: formatDate(q.validUntil, L) }) },
  ].filter((s) => !!s);

  return (
    <Page className="q-page">
      <div className="q-body">
        <header className="q-hero">
          <p className="t-title-m em num">
            {t('eyebrow', { number: q.number })}
            {q.version > 1 && <span className="muted"> · {t('version', { n: q.version })}</span>}
          </p>
          <h1 className="t-display-l em">{q.title || t('fallbackTitle')}</h1>
          {facts.length > 0 && (
            <ul className="facts">
              {facts.map((f) => (
                <li key={f.text}>
                  {f.icon}
                  {f.text}
                </li>
              ))}
            </ul>
          )}
          {states.map((s) => (
            <div key={s.k} className="q-state" data-k={s.k} id={s === states[0] ? 'q-state' : undefined} tabIndex={-1}>
              <span className="mark">{s.icon}</span>
              <p className="t-title-l em">{s.text}</p>
            </div>
          ))}
          {(expired || q.status === 'declined') && (
            <a className="m-btn m m-state write" href={wa} target="_blank" rel="noopener noreferrer">
              <SymWhatsapp />
              {t('question')}
            </a>
          )}
          {q.message && <p className="t-lede msg">{q.message}</p>}
        </header>

        <WorkShare parts={parts} lang={L} />

        <section className="q-items" aria-labelledby="q-items">
          <h2 className="t-display-s em" id="q-items">
            {t('items')}
          </h2>
          {items.map((l, i) => (
            <Item key={i} line={l} lang={L} half={half.has(i)} />
          ))}
        </section>

        <aside className="q-sum" aria-label={tk('summary')}>
          <div className="m-card vivid box">
            <dl>
              {discounts.length > 0 && (
                <>
                  <div>
                    <dt>{t('subtotal')}</dt>
                    <dd>{formatUsd(totals.subtotal)}</dd>
                  </div>
                  {discounts.map((d, i) => (
                    <div key={i}>
                      <dt>
                        {bi(d.nameEs, d.nameEn, L)}
                        {bi(d.descEs, d.descEn, L) && <small>{bi(d.descEs, d.descEn, L)}</small>}
                      </dt>
                      <dd>−{formatUsd(-lineTotal(d))}</dd>
                    </div>
                  ))}
                </>
              )}
              <div className="total">
                <dt className="t-title-l em">{t('total')}</dt>
                <dd>{formatUsd(totals.total)}</dd>
              </div>
              {totals.deposit > 0 && (
                <div className="split">
                  <div>
                    <dt>{t('deposit', { pct: q.depositPercent })}</dt>
                    <dd>{formatUsd(totals.deposit)}</dd>
                  </div>
                  <div>
                    <dt>{t('balance')}</dt>
                    <dd>{formatUsd(totals.balance)}</dd>
                  </div>
                </div>
              )}
            </dl>
            <Accept token={q.token} can={canAccept} wa={wa} total={formatUsd(totals.total)} note={t('acceptNote', { pct: q.depositPercent })} />
          </div>
          <div className="more">
            <a className="m-btn tonal m m-state" href={wa} target="_blank" rel="noopener noreferrer">
              <SymWhatsapp />
              {t('question')}
            </a>
            <PrintButton label={t('print')} />
          </div>
          <p className="t-body-m muted fine">
            {t('taxNote')} {q.validUntil && !expired && t('validUntil', { date: formatDate(q.validUntil, L) })}{' '}
            <Link href="/terms" transitionTypes={FORWARD}>
              {t('terms')}
            </Link>
          </p>
        </aside>
      </div>
    </Page>
  );
}
