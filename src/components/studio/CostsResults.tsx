'use client';

/*
 * What the numbers of Cost basis give, as they are changed and before they are
 * saved. All of it comes from the functions the quotes use (lib/pricing.ts).
 */
import type { ReactNode } from 'react';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { addDays, exact, formatDate, formatHours, formatUsd, ON_CAMERA, partLabel, quoteTotals, shares, suggestedCents, sumHours, todaySV, workParts, workSteps, type CostSettings, type PartKey } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { SymCheck, SymUndo } from '@/components/m3/icons';
import { Card, Count, Fields, Pick, State } from './form';

/** What one service gives with some numbers, and what it gave with the saved ones. */
export interface Result {
  service: Service;
  hours: number;
  suggested: number;
  /** The price it has, or the one just taken from what is suggested. Null: typed on each quote. */
  price: number | null;
  before: { hours: number; suggested: number; price: number | null };
}

export function resultsOf(services: Service[], saved: CostSettings, live: CostSettings, taken: Record<string, number>): Result[] {
  return services
    .map((service): Result => {
      const was = sumHours(workParts(service.work, saved));
      const hours = sumHours(workParts(service.work, live));
      const price = service.priceMode === 'from' && !service.priceCents ? null : service.priceCents;
      return {
        service,
        hours,
        suggested: suggestedCents(hours, live),
        price: taken[service.id] ?? price,
        before: { hours: was, suggested: suggestedCents(was, saved), price },
      };
    })
    .filter((r) => r.hours > 0 || r.before.hours > 0);
}

const signed = (cents: number) => `${cents < 0 ? '−' : '+'}${formatUsd(Math.abs(cents))}`;
/** What each hour of the job is paid with its price. */
const anHour = (price: number, hours: number) => formatUsd(Math.round(price / hours));
/** What it was, under what it is now. */
const Was = ({ now, was }: { now: string; was: string }) => (now === was ? null : <small>was {was}</small>);

/* ---- every service --------------------------------------------------------- */

/** Every service with hours behind it, in its group: pressed, its sum is shown. */
export function Effects({ results, chosen, onChoose, hourCents }: { results: Result[]; chosen: string; onChoose: (id: string) => void; hourCents: number }) {
  const moved = results.filter((r) => r.suggested !== r.before.suggested).length;
  const priced = results.filter((r) => r.price !== null && r.service.priceMode === 'fixed' && r.hours > 0);
  const earned = priced.length ? priced.reduce((n, r) => n + r.price!, 0) / sumHours(priced.map((r) => ({ key: 'extra', hours: r.hours }))) : 0;
  return (
    <Card
      className="sa-effects"
      title="What it does to your services"
      hint="These numbers set the hours and the suggested price. Your own price stays as it is until you change it."
      aside={moved > 0 && <State is="warn">{`${moved} of ${results.length} change`}</State>}
    >
      <div className="sa-groups-in">
        {SERVICE_GROUPS.map((g) => {
          const list = results.filter((r) => r.service.group === g.id);
          if (!list.length) return null;
          return (
            <section key={g.id} aria-label={g.en}>
              <div className="sa-eff-head">
                <h3 className="t-title-s em">{g.es}</h3>
                <span aria-hidden="true">Suggested</span>
                <span aria-hidden="true">Yours</span>
              </div>
              <ul className="m-list">
                {list.map(({ service: s, hours, suggested, price, before }) => {
                  const diff = price === null ? 0 : price - suggested;
                  const h = formatHours(hours, 'en');
                  const old = formatHours(before.hours, 'en');
                  return (
                    <li key={s.id}>
                      <button type="button" className="m-item m-state sa-eff" aria-pressed={s.id === chosen} onClick={() => onChoose(s.id)}>
                        <span>
                          <b>{s.nameEs}</b>
                          <small>
                            {h} h of work{h !== old && `, was ${old}`}
                          </small>
                        </span>
                        <span className={suggested === before.suggested ? undefined : 'moved'}>
                          <span className="vh">Suggested </span>
                          <b>
                            <Count value={suggested} format={formatUsd} />
                          </b>
                          <Was now={formatUsd(suggested)} was={formatUsd(before.suggested)} />
                        </span>
                        <span className={price === before.price ? undefined : 'moved'}>
                          <span className="vh">Yours </span>
                          <b className={price === null ? 'none' : undefined}>{price === null ? 'Per quote' : formatUsd(price)}</b>
                          {price !== before.price && <small>was {formatUsd(before.price ?? 0)}</small>}
                          {diff !== 0 && (
                            <small className={diff < 0 ? 'neg' : undefined}>
                              {formatUsd(Math.abs(diff))} {diff < 0 ? 'under' : 'over'}
                            </small>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {earned > 0 && (
        <p className="t-body-m muted">
          All together, your set prices pay {formatUsd(Math.round(earned))} for each hour of work. Your hour is {formatUsd(hourCents)}.
        </p>
      )}
    </Card>
  );
}

/* ---- the sum of one ---------------------------------------------------------- */

const STEP: Record<PartKey, string> = {
  coverage: 'Coverage',
  session: 'Session',
  prep: 'Planning, backup and delivery',
  select: 'Choosing',
  edit: 'Editing',
  retouch: 'Retouching',
  extra: 'Other work',
};

/** How a suggested price comes out, step by step, and what to do with it. */
export function Steps({ result, results, saved, live, onChoose, onTake }: { result: Result; results: Result[]; saved: CostSettings; live: CostSettings; onChoose: (id: string) => void; /** takes the suggested price as his; null goes back */ onTake: (cents: number | null) => void }) {
  const { service: s, hours, suggested, price, before } = result;
  const was = new Map(workSteps(s.work, saved).map((p) => [p.key, p.hours]));
  const taken = price !== before.price;
  return (
    <Card id="sum" className="sa-sum-card" title="How the price comes out" hint="Every part of the work in hours, times your hour.">
      <Fields>
        <Pick size="full" label="Service" value={s.id} onChange={onChoose}>
          {SERVICE_GROUPS.map((g) => {
            const list = results.filter((r) => r.service.group === g.id);
            return (
              list.length > 0 && (
                <optgroup key={g.id} label={g.es}>
                  {list.map((r) => (
                    <option key={r.service.id} value={r.service.id}>
                      {r.service.nameEs}
                    </option>
                  ))}
                </optgroup>
              )
            );
          })}
        </Pick>
      </Fields>
      <ol className="sa-steps">
        {workSteps(s.work, live).map((p) => {
          const old = was.get(p.key) ?? 0;
          return (
            <li key={p.key} className={exact(old) === exact(p.hours) ? undefined : 'moved'}>
              <span>
                <b>{STEP[p.key]}</b>
                <small>{p.how.replace(/(\d) (?=s\b|h\b|photo)/g, '$1\u00a0')}</small>
              </span>
              <span>
                <b>{exact(p.hours)} h</b>
                <Was now={exact(p.hours)} was={exact(old)} />
              </span>
            </li>
          );
        })}
        <li className="all">
          <span>
            <b>Hours of work</b>
            <small>
              {exact(hours)} h × {formatUsd(live.hourCents)} = {formatUsd(Math.round(hours * live.hourCents))}, rounded to{'\u00a0'}$5
            </small>
          </span>
          <span>
            <b>{exact(hours)} h</b>
            <Was now={exact(hours)} was={exact(before.hours)} />
          </span>
        </li>
      </ol>
      <div className="sa-result">
        <div>
          <p className="t-label-l">Suggested price</p>
          <p className="t-display-s em">
            <Count value={suggested} format={formatUsd} />
          </p>
          {suggested !== before.suggested && (
            <p className="t-body-m">
              {signed(suggested - before.suggested)}, was {formatUsd(before.suggested)}
            </p>
          )}
        </div>
        <div>
          <p className="t-label-l">Your price</p>
          <p className="t-display-s em">{price === null ? 'Per quote' : formatUsd(price)}</p>
          <p className="t-body-m">{price === null ? 'You type it each time.' : taken ? `Was ${formatUsd(before.price ?? 0)}. It counts when you save.` : hours > 0 && `Pays ${anHour(price, hours)} an hour.`}</p>
        </div>
        {s.priceMode === 'fixed' && (taken || (suggested > 0 && suggested !== price)) && (
          <div className="s-acts">
            {suggested > 0 && suggested !== price && (
              <button type="button" className="m-btn m-state" onClick={() => onTake(suggested)}>
                <SymCheck />
                Use {formatUsd(suggested)} as your price
              </button>
            )}
            {taken && (
              <button type="button" className="m-btn text m-state" onClick={() => onTake(null)}>
                <SymUndo />
                Keep {formatUsd(before.price ?? 0)}
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---- what the client sees ------------------------------------------------------ */

/** The words of the quote page and the site, in Spanish as the client reads them. */
export type ClientWords = Record<'seeMe' | 'moneyTitle' | 'total' | 'deposit' | 'balance' | 'validUntil' | 'from' | 'launch', string>;

const fill = (text: string, v: Record<string, ReactNode>) => text.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

/** A new quote with only this service, and what the site says of its price. */
export function ClientSees({ result, results, live, words, sitePrices }: { result: Result; results: Result[]; live: CostSettings; words: ClientWords; /** prices are on in Site, Services */ sitePrices: boolean }) {
  const { service: s, hours, suggested, price } = result;
  const parts = workParts(s.work, live);
  const onCamera = sumHours(parts.filter((p) => ON_CAMERA.has(p.key)));
  const of = new Map(shares(parts).map((p) => [p.key, p.share]));
  const sums = quoteTotals([{ kind: 'item', qty: 1, unitCents: price ?? suggested }], live.depositPercent);
  // the site says the lowest price of the group
  const group = results.filter((r) => r.service.group === s.group && r.service.isPublic && r.price !== null);
  const from = group.length ? Math.min(...group.map((r) => r.price!)) : null;
  const h = (n: number) => formatHours(n, 'es');
  return (
    <Card className="sa-client" title="What the client sees" hint="On a new quote with only this service. Quotes already made stay as they are.">
      <div className="sa-paper" lang="es">
        <h3 className="t-title-l em">{s.nameEs}</h3>
        {onCamera > 0 && <p className="t-body-l">{fill(words.seeMe, { onCamera: h(onCamera), total: h(hours) })}</p>}
        <h4 className="t-title-s em">{words.moneyTitle}</h4>
        <div className="bar" aria-hidden="true">
          {parts.map((p, i) => (
            <span key={p.key} data-c={i} style={{ flexGrow: of.get(p.key) }} />
          ))}
        </div>
        <ul>
          {parts.map((p, i) => (
            <li key={p.key}>
              <i data-c={i} aria-hidden="true" />
              <span>
                {partLabel(p, 'es')}
                <small>{h(p.hours)} h</small>
              </span>
              <b>{Math.round((of.get(p.key) ?? 0) * 100)}%</b>
            </li>
          ))}
        </ul>
        <dl>
          <div className="total">
            <dt>{words.total}</dt>
            <dd>
              <Count value={sums.total} format={formatUsd} />
            </dd>
          </div>
          {sums.deposit > 0 && (
            <>
              <div>
                <dt>{fill(words.deposit, { pct: live.depositPercent })}</dt>
                <dd>{formatUsd(sums.deposit)}</dd>
              </div>
              <div>
                <dt>{words.balance}</dt>
                <dd>{formatUsd(sums.balance)}</dd>
              </div>
            </>
          )}
        </dl>
        <p className="t-body-m muted">{fill(words.validUntil, { date: formatDate(addDays(todaySV(), live.validityDays), 'es') })}</p>
      </div>
      {price === null && <p className="t-body-m muted">You type the price of this one on each quote: here it has the suggested one.</p>}
      <div className="sa-onsite">
        <p className="t-title-s em">On the site</p>
        {!sitePrices ? (
          <p className="t-body-m muted">Prices are off, in Site, Services.</p>
        ) : !s.isPublic || from === null ? (
          <p className="t-body-m muted">This one is only on quotes.</p>
        ) : (
          <p lang="es" className="t-body-l">
            {SERVICE_GROUPS.find((g) => g.id === s.group)?.es}, {fill(words.from, { price: formatUsd(from) })}
            {live.launchLabel && <span className="sa-tag">{words.launch}</span>}
          </p>
        )}
      </div>
    </Card>
  );
}
