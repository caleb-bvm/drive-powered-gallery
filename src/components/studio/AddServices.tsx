'use client';

import { useState } from 'react';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatUsd } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { SymCheck } from '@/components/m3/icons';
import { Dialog } from './form';

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const priceOf = (s: Service) => (s.priceMode === 'from' ? (s.priceCents ? `from ${formatUsd(s.priceCents)}` : 'price on the quote') : formatUsd(s.priceCents));

/** Every service in one window, to add several to a quote at once. */
export function AddServices({ services, onAdd, onClose }: { services: Service[]; onAdd: (s: Service[]) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const list = services.filter((s) => words.every((w) => plain(`${s.nameEs} ${s.nameEn}`).includes(w)));
  const picked = services.filter((s) => chosen.includes(s.id));
  return (
    <Dialog
      title="Add services"
      size="wide"
      onClose={onClose}
      foot={
        <>
          <span className="small" aria-live="polite">
            {picked.length ? picked.map((s) => s.nameEs).join(', ') : 'Nothing chosen yet'}
          </span>
          <button type="button" className="pill solid" disabled={!picked.length} onClick={() => (onAdd(picked), onClose())}>
            {picked.length > 1 ? `Add ${picked.length} lines` : 'Add line'}
          </button>
        </>
      }
    >
      <div className="ptools">
        <div className="find">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="M15 15l5 5" />
          </svg>
          <input type="search" placeholder="Search services" aria-label="Search services" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {SERVICE_GROUPS.map((g) => {
        const own = list.filter((s) => s.group === g.id);
        return own.length ? (
          <section key={g.id} className="offer">
            <h3>{g.es}</h3>
            <div className="fields">
              {own.map((s) => {
                const on = chosen.includes(s.id);
                return (
                  <button key={s.id} type="button" className="offered" aria-pressed={on} onClick={() => setChosen((l) => (on ? l.filter((x) => x !== s.id) : [...l, s.id]))}>
                    <span>
                      {s.nameEs}
                      <small>{priceOf(s)}</small>
                    </span>
                    <i>{on && <SymCheck />}</i>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null;
      })}
      {!list.length && <p className="small">No service has that name.</p>}
    </Dialog>
  );
}
