'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { QuoteSummary } from '@/lib/quotes';
import { formatUsd } from '@/lib/pricing';
import { fmt } from '@/lib/studio-format';
import { Chips, Find, matches } from './Find';

type State = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired';
const STATES: Record<State, { name: string; lamp: string }> = {
  sent: { name: 'Waiting', lamp: ' on' },
  draft: { name: 'Draft', lamp: ' half' },
  accepted: { name: 'Accepted', lamp: ' done' },
  declined: { name: 'Declined', lamp: '' },
  expired: { name: 'Expired', lamp: '' },
};

export function QuotesList({ quotes }: { quotes: QuoteSummary[] }) {
  const router = useRouter();
  const [f, setF] = useState<State | 'all'>('all');
  const [q, setQ] = useState('');
  const st = (x: QuoteSummary): State => (x.expired ? 'expired' : (x.status as State));
  const list = quotes.filter((x) => (f === 'all' || st(x) === f) && matches(q, x.number, x.clientName, x.title, x.eventDate, fmt(x.eventDate)));
  const accepted = quotes.filter((x) => x.status === 'accepted').reduce((s, x) => s + x.totalCents, 0);

  return (
    <>
      <div className="bar">
        <Find value={q} onChange={setQ} label="Client, event, number" />
        <Chips
          label="Show"
          options={[{ id: 'all' as const, name: 'All', n: quotes.length }, ...(Object.keys(STATES) as State[]).map((id) => ({ id, name: STATES[id].name, n: quotes.filter((x) => st(x) === id).length }))]}
          value={f}
          onChange={setF}
        />
        <span className="small">{formatUsd(accepted)} accepted</span>
      </div>
      {list.length ? (
        <div className="scroll">
          <table className="qtable">
            <thead>
              <tr>
                <th>Client</th>
                <th>Event</th>
                <th>Total</th>
                <th>Status</th>
                <th>Valid until</th>
                <th>Opened</th>
                <th>Quote</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr
                  key={x.id}
                  onClick={(e) => {
                    // the link itself already works; selecting text is not a click
                    if ((e.target as Element).closest('a') || window.getSelection()?.toString()) return;
                    router.push(`/studio/quotes/${x.id}`);
                  }}
                >
                  <td className="c-client">
                    <Link href={`/studio/quotes/${x.id}`}>
                      <b>{x.clientName || x.number}</b>
                    </Link>
                  </td>
                  <td className="c-event">
                    {x.title || '—'}
                    {x.eventDate && <small className="blk">{fmt(x.eventDate)}</small>}
                  </td>
                  <td className="t c-sum">
                    <span className="sum">{formatUsd(x.totalCents)}</span>
                  </td>
                  <td className="t c-state">
                    <span className={`lamp${STATES[st(x)].lamp}`}>{STATES[st(x)].name}</span>
                  </td>
                  <td className="t c-valid">{x.validUntil ? fmt(x.validUntil) : '—'}</td>
                  <td className="t c-open">{x.openedAt ? `${fmt(x.openedAt)}${x.openCount > 1 ? ` · ${x.openCount}×` : ''}` : x.sentAt ? 'Not opened yet' : <span className="nil">—</span>}</td>
                  <td className="t c-num">
                    {x.number}
                    {x.version > 1 && <small> v{x.version}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="none">No quotes match.</p>
      )}
    </>
  );
}
