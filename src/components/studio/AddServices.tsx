'use client';

import { useState } from 'react';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatUsd } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { SymAdd, SymCheck } from '@/components/m3/icons';
import { Find, matches } from './Find';
import { Dialog } from './form';

const priceOf = (s: Service) => (s.priceMode === 'from' ? (s.priceCents ? `from ${formatUsd(s.priceCents)}` : 'price on the quote') : formatUsd(s.priceCents));

/** Every service in one window, to add several to a quote at once. */
export function AddServices({ services, onAdd, onClose }: { services: Service[]; onAdd: (s: Service[]) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const list = services.filter((s) => matches(q, s.nameEs, s.nameEn));
  const picked = services.filter((s) => chosen.includes(s.id));
  return (
    <Dialog
      title="Add services"
      size="wide list"
      dirty={chosen.length > 0}
      onClose={onClose}
      foot={
        <>
          <p className="t-body-m sa-picked" aria-live="polite">
            {picked.length ? picked.map((s) => s.nameEs).join(', ') : 'Nothing chosen yet'}
          </p>
          <button type="button" className="m-btn m-state" disabled={!picked.length} onClick={() => (onAdd(picked), onClose())}>
            {picked.length > 1 ? `Add ${picked.length} lines` : 'Add line'}
          </button>
        </>
      }
    >
      <div className="s-tools">
        <Find value={q} onChange={setQ} label="Search services" />
      </div>
      <div className="sa-offer">
        {SERVICE_GROUPS.map((g) => {
          const own = list.filter((s) => s.group === g.id);
          return own.length ? (
            <section key={g.id}>
              <h3 className="t-title-m em">{g.es}</h3>
              <div className="m-list">
                {own.map((s) => {
                  const on = chosen.includes(s.id);
                  return (
                    <button key={s.id} type="button" className="m-item m-state" aria-pressed={on} onClick={() => setChosen((l) => (on ? l.filter((x) => x !== s.id) : [...l, s.id]))}>
                      <b className="grow">{s.nameEs}</b>
                      <small>{priceOf(s)}</small>
                      {on ? <SymCheck /> : <SymAdd />}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null;
        })}
      </div>
      {!list.length && <p className="t-body-l muted">No service has that name.</p>}
    </Dialog>
  );
}
