'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import type { QuoteSummary } from '@/lib/quotes';
import { formatUsd } from '@/lib/pricing';
import { fmt } from '@/lib/studio-format';
import { SymBlock, SymCheck, SymEditNote, SymHistory, SymHourglassTop, SymRequestQuote } from '@/components/m3/icons';
import { FORWARD } from '@/components/m3/Page';
import { Chips, Find, matches } from './Find';
import { State } from './form';
import { useFlow } from './motion';

type Stage = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired';
const STAGES: Record<Stage, { name: string; is: 'on' | 'warn' | 'bad' | 'off'; icon: typeof SymCheck }> = {
  sent: { name: 'Waiting', is: 'warn', icon: SymHourglassTop },
  draft: { name: 'Draft', is: 'off', icon: SymEditNote },
  accepted: { name: 'Accepted', is: 'on', icon: SymCheck },
  declined: { name: 'Declined', is: 'off', icon: SymBlock },
  expired: { name: 'Expired', is: 'bad', icon: SymHistory },
};
const stageOf = (x: QuoteSummary): Stage => (x.expired ? 'expired' : x.status);
const openedText = (x: QuoteSummary) => (x.openedAt ? `Opened ${fmt(x.openedAt)}${x.openCount > 1 ? `, ${x.openCount} times` : ''}` : x.sentAt ? 'Not opened yet' : 'Not sent yet');

export function QuotesList({ quotes }: { quotes: QuoteSummary[] }) {
  const [f, setF] = useState<Stage | 'all'>('all');
  const [q, setQ] = useState('');
  const isIn = (k: Stage) => quotes.filter((x) => stageOf(x) === k);
  const list = quotes.filter((x) => (f === 'all' || stageOf(x) === f) && matches(q, x.number, x.clientName, x.title, x.eventDate, fmt(x.eventDate)));
  const box = useRef<HTMLUListElement>(null);
  useFlow(box, list.map((x) => x.id).join());
  const sum = (k: Stage) => formatUsd(isIn(k).reduce((s, x) => s + x.totalCents, 0));

  return (
    <>
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Quotes</h1>
          {quotes.length > 0 && (
            <p className="t-body-l">
              {sum('accepted')} accepted, {sum('sent')} waiting for an answer
            </p>
          )}
        </div>
      </header>
      {quotes.length > 0 && (
        <div className="s-bar">
          <Find value={q} onChange={setQ} label="Client, event, number" />
          <Chips label="Show" options={[{ id: 'all' as const, name: 'All', n: quotes.length }, ...(Object.keys(STAGES) as Stage[]).map((id) => ({ id, name: STAGES[id].name, n: isIn(id).length }))]} value={f} onChange={setF} />
        </div>
      )}
      {list.length > 0 ? (
        <ul ref={box} className="sa-quotes">
          {list.map((x) => {
            const { name, is, icon: Icon } = STAGES[stageOf(x)];
            return (
              <li key={x.id}>
                <Link className="sa-row m-state" href={`/studio/quotes/${x.id}`} transitionTypes={FORWARD}>
                  <span className={`m-shape sa-mark ${is}`} aria-hidden="true">
                    <Icon fill />
                  </span>
                  <span className="sa-who">
                    {x.clientName ? <b className="t-title-m em">{x.clientName}</b> : <b className="t-title-m muted">No client yet</b>}
                    <small>
                      {x.title || 'No event yet'}
                      {x.eventDate && <span> {fmt(x.eventDate)}</span>}
                    </small>
                  </span>
                  <State is={is}>{name}</State>
                  <span className="sa-when">
                    <span>{x.validUntil ? `Valid until ${fmt(x.validUntil)}` : 'No end date'}</span>
                    <span>{openedText(x)}</span>
                  </span>
                  <span className="sa-sum-of">
                    <b className="t-title-l em">{formatUsd(x.totalCents)}</b>
                    <small>
                      {x.number}
                      {x.version > 1 && ` v${x.version}`}
                    </small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="s-none">
          <span className="m-shape" aria-hidden="true">
            <SymRequestQuote />
          </span>
          {quotes.length ? (
            <>
              <p className="t-body-l">No quotes match.</p>
              <button type="button" className="m-btn tonal m-state" onClick={() => (setQ(''), setF('all'))}>
                Show all
              </button>
            </>
          ) : (
            <>
              <h2 className="t-title-l em">No quotes yet</h2>
              <p className="t-body-l">Start one from a package: the lines, hours and “why” notes come from your services.</p>
              <Link className="m-btn m-state" href="/studio/quotes/new" transitionTypes={FORWARD}>
                New quote
              </Link>
            </>
          )}
        </div>
      )}
    </>
  );
}
