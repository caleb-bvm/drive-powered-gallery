'use client';

import Link from 'next/link';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { reorderService } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatHours, formatUsd, suggestedCents, sumHours, workParts, type CostSettings } from '@/lib/pricing';
import { UNIT_LABEL, type Service } from '@/lib/sales-types';
import { useToast } from './Toast';

export function priceText(s: Pick<Service, 'priceCents' | 'priceMode' | 'unit'>) {
  const u = UNIT_LABEL[s.unit].en;
  if (s.priceMode === 'from' && !s.priceCents) return u ? `Price per quote, ${u}` : 'Price per quote';
  return `${s.priceMode === 'from' ? 'from ' : ''}${formatUsd(s.priceCents)}${u ? ` ${u}` : ''}`;
}

export function ServicesList({ services, costs }: { services: Service[]; costs: CostSettings }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, Toast] = useToast();

  const move = (id: string, dir: -1 | 1) =>
    start(async () => {
      const r = await reorderService(id, dir);
      if (!r.ok) return toast(r.error);
      router.refresh();
    });

  return (
    <div className="svc">
      {SERVICE_GROUPS.map((g) => {
        const list = services.filter((s) => s.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} className="step">
            <div className="row">
              <h2>{g.es}</h2>
              <Link className="pill sm" href={`/studio/services/new?group=${g.id}`}>
                Add to {g.en.toLowerCase()}
              </Link>
            </div>
            <div className="scroll">
              <table className="svct">
                <colgroup>
                  <col />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: 92 }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Price</th>
                    <th>Hours of work</th>
                    <th title="Hours × the value of your hour. Private.">Suggested</th>
                    <th>Shown</th>
                    <th aria-label="Order" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((s, i) => {
                    const hours = sumHours(workParts(s.work, costs));
                    const sug = suggestedCents(hours, costs);
                    const diff = s.priceCents - sug;
                    return (
                      <tr key={s.id} className={s.active ? undefined : 'off'}>
                        <td>
                          <Link href={`/studio/services/${s.id}`} className="svcname">
                            <b>{s.nameEs}</b>
                            {s.popular && <em className="tag">Most chosen</em>}
                          </Link>
                          <small>{s.nameEn && s.nameEn !== s.nameEs ? s.nameEn : ''}</small>
                        </td>
                        <td className="t">{priceText(s)}</td>
                        <td className="t">{hours > 0 ? `${formatHours(hours, 'en')} h` : '—'}</td>
                        <td className="t">
                          {hours > 0 ? (
                            <>
                              {formatUsd(sug)}
                              {diff !== 0 && s.priceMode === 'fixed' && <small className={diff < 0 ? 'neg' : undefined}> {diff > 0 ? '+' : '−'}{formatUsd(Math.abs(diff))}</small>}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="t">{!s.active ? 'Hidden' : s.isPublic ? 'Site and quotes' : 'Quotes only'}</td>
                        <td className="t">
                          <span className="ord">
                            <button className="ib" aria-label={`Move ${s.nameEs} up`} disabled={pending || i === 0} onClick={() => move(s.id, -1)}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
                            </button>
                            <button className="ib" aria-label={`Move ${s.nameEs} down`} disabled={pending || i === list.length - 1} onClick={() => move(s.id, 1)}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                            </button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <p className="small">Hours are rounded to the half hour. A hidden service stays in old quotes but can't be added to new ones. A dash means no work is entered for that service.</p>
      {Toast}
    </div>
  );
}
