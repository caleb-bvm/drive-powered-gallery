import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin';
import { listQuotes } from '@/lib/quotes';
import { formatUsd } from '@/lib/pricing';
import { fmt } from '@/lib/studio-format';

export const metadata = { title: 'Quotes' };

const STATUS: Record<string, string> = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined' };

export default async function QuotesPage() {
  await requireAdminPage();
  const quotes = await listQuotes();
  const open = quotes.filter((q) => q.status === 'sent' && !q.expired);
  const accepted = quotes.filter((q) => q.status === 'accepted');
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Quotes</h1>
          <p>Each quote itemizes what the client gets and the hours behind it, with a private link you send by WhatsApp or email.</p>
        </div>
        <Link className="pill solid" href="/studio/quotes/new">
          New quote
        </Link>
      </div>
      {quotes.length > 0 && (
        <div className="figs">
          <div>
            <b>{quotes.length}</b>
            <span>quotes</span>
          </div>
          <div>
            <b>{open.length}</b>
            <span>waiting for an answer</span>
          </div>
          <div>
            <b>{accepted.length}</b>
            <span>accepted</span>
          </div>
          <div>
            <b>{formatUsd(accepted.reduce((s, q) => s + q.totalCents, 0))}</b>
            <span>accepted value</span>
          </div>
        </div>
      )}
      {quotes.length ? (
        <div className="scroll" style={{ paddingBottom: 120 }}>
          <table className="qtable">
            <thead>
              <tr>
                <th>Quote</th>
                <th>Client</th>
                <th>Event</th>
                <th>Total</th>
                <th>Status</th>
                <th>Valid until</th>
                <th>Opened</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id}>
                  <td className="t">
                    <Link href={`/studio/quotes/${q.id}`}>
                      <b>{q.number}</b>
                    </Link>
                    {q.version > 1 && <small> v{q.version}</small>}
                  </td>
                  <td>
                    <Link href={`/studio/quotes/${q.id}`}>{q.clientName || '—'}</Link>
                  </td>
                  <td>
                    {q.title || '—'}
                    {q.eventDate && <small className="blk">{fmt(q.eventDate)}</small>}
                  </td>
                  <td className="t">{formatUsd(q.totalCents)}</td>
                  <td className="t">
                    <span className={`st st-${q.expired ? 'expired' : q.status}`}>{q.expired ? 'Expired' : STATUS[q.status] ?? q.status}</span>
                  </td>
                  <td className="t">{q.validUntil ? fmt(q.validUntil) : '—'}</td>
                  <td className="t">{q.openedAt ? `${fmt(q.openedAt)}${q.openCount > 1 ? ` · ${q.openCount}×` : ''}` : q.sentAt ? 'Not yet' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <section className="step">
          <h2>No quotes yet</h2>
          <p>Start one from a package: the lines, hours and “why” notes come from your services.</p>
        </section>
      )}
    </main>
  );
}
