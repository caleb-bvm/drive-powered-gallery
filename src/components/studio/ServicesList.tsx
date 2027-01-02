'use client';

import Link from 'next/link';
import { useRef, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { reorderService } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { formatHours, formatUsd, suggestedCents, sumHours, workParts, type CostSettings } from '@/lib/pricing';
import { UNIT_LABEL, type Service } from '@/lib/sales-types';
import { SymAdd, SymArrowDownward, SymArrowUpward, SymRequestQuote, SymVisibilityOff, SymWeb } from '@/components/m3/icons';
import { FORWARD } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';
import { Card } from './form';
import { useFlow } from './motion';
import { tried } from './tried';

function priceText(s: Service) {
  const u = UNIT_LABEL[s.unit].en;
  if (s.priceMode === 'from' && !s.priceCents) return ['Per quote', u];
  return [`${s.priceMode === 'from' ? 'from ' : ''}${formatUsd(s.priceCents)}`, u];
}

/** The services of a group: moved up or down, each goes to its place. */
function Flow({ order, children }: { order: string; children: ReactNode }) {
  const box = useRef<HTMLUListElement>(null);
  useFlow(box, order);
  return (
    <ul ref={box} className="m-list">
      {children}
    </ul>
  );
}

/** The services by their group, as many groups beside each other as fit, so that the whole list is seen at once. */
export function ServicesList({ services, costs }: { services: Service[]; costs: CostSettings }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toast = useSnack();

  const move = (id: string, dir: -1 | 1) =>
    start(async () => {
      const r = await tried(reorderService(id, dir));
      if (!r.ok) return toast(r.error);
      router.refresh();
    });

  return (
    <>
      <div className="sa-groups">
        {SERVICE_GROUPS.map((g) => {
          const list = services.filter((s) => s.group === g.id);
          if (!list.length) return null;
          return (
            <Card
              key={g.id}
              title={g.es}
              aside={
                <Link className="m-btn text m-state" href={`/studio/services/new?group=${g.id}`} transitionTypes={FORWARD} aria-label={`Add to ${g.en.toLowerCase()}`}>
                  <SymAdd />
                  Add
                </Link>
              }
            >
              <Flow order={list.map((s) => s.id).join()}>
                {list.map((s, i) => {
                  const hours = sumHours(workParts(s.work, costs));
                  const sug = suggestedCents(hours, costs);
                  const diff = s.priceMode === 'fixed' ? s.priceCents - sug : 0;
                  const [price, unit] = priceText(s);
                  const [Shown, where] = !s.active ? [SymVisibilityOff, 'Hidden'] : s.isPublic ? [SymWeb, 'Site and quotes'] : [SymRequestQuote, 'Quotes only'];
                  return (
                    <li key={s.id}>
                      <div className={`m-item m-state sa-service${s.active ? '' : ' off'}`}>
                        <span className="grow">
                          <Link href={`/studio/services/${s.id}`} transitionTypes={FORWARD}>
                            <b>{s.nameEs}</b>
                          </Link>
                          {s.popular && <span className="sa-tag">Most chosen</span>}
                          {s.nameEn && s.nameEn !== s.nameEs && <small>{s.nameEn}</small>}
                          <small className="sa-facts">
                            <span>
                              <Shown />
                              {where}
                            </span>
                            {hours > 0 && (
                              <span title="Hours × the value of your hour. Private.">
                                {formatHours(hours, 'en')} h, suggested {formatUsd(sug)}
                                {diff !== 0 && <em className={diff < 0 ? 'neg' : undefined}> ({diff > 0 ? '+' : '−'}{formatUsd(Math.abs(diff))})</em>}
                              </span>
                            )}
                          </small>
                        </span>
                        <span className="sa-price">
                          <b>{price}</b>
                          {unit && <small>{unit}</small>}
                        </span>
                        <span className="sa-order">
                          <button type="button" className="m-icon m-state" aria-label={`Move ${s.nameEs} up`} disabled={pending || i === 0} onClick={() => move(s.id, -1)}>
                            <SymArrowUpward />
                          </button>
                          <button type="button" className="m-icon m-state" aria-label={`Move ${s.nameEs} down`} disabled={pending || i === list.length - 1} onClick={() => move(s.id, 1)}>
                            <SymArrowDownward />
                          </button>
                        </span>
                      </div>
                    </li>
                  );
                })}
              </Flow>
            </Card>
          );
        })}
      </div>
      <p className="t-body-m muted">Hours are rounded to the half hour. A hidden service stays in old quotes but can’t be added to new ones.</p>
    </>
  );
}
