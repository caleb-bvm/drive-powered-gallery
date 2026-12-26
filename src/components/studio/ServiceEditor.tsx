'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeService, storeService } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS, type PriceMode, type PriceUnit, type ServiceKind } from '@/lib/catalog-seed';
import { formatHours, formatUsd, parseUsd, partLabel, suggestedCents, sumHours, workParts, type CostSettings, type WorkSpec } from '@/lib/pricing';
import type { Service, ValueNote } from '@/lib/sales-types';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

const KINDS: { id: ServiceKind; label: string }[] = [
  { id: 'package', label: 'Package' },
  { id: 'addon', label: 'Add-on' },
  { id: 'print', label: 'Print' },
  { id: 'other', label: 'Other' },
];

const UNITS: { id: PriceUnit; label: string }[] = [
  { id: 'flat', label: 'Per job' },
  { id: 'month', label: 'Per month' },
  { id: 'hour', label: 'Per hour' },
  { id: 'each', label: 'Each (prints)' },
];

const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** The private side panel: hours part by part, suggested price, your price. */
export function WorkPanel({ work, priceCents, costs }: { work: WorkSpec; priceCents: number; costs: CostSettings }) {
  const parts = workParts(work, costs);
  const hours = sumHours(parts);
  const sug = suggestedCents(hours, costs);
  return (
    <div className="panel dark">
      <h2>Only you see this</h2>
      {parts.length ? (
        <table className="hours">
          <tbody>
            {parts.map((p) => (
              <tr key={p.key}>
                <td>{partLabel(p, 'en')}</td>
                <td className="t">{formatHours(p.hours, 'en')} h</td>
              </tr>
            ))}
            <tr className="sum">
              <td>Hours of work</td>
              <td className="t">{formatHours(hours, 'en')} h</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <p className="small">No work entered. Prints and items without hours show only their price.</p>
      )}
      {hours > 0 && (
        <dl className="priv">
          <div>
            <dt>Suggested ({formatUsd(costs.hourCents)}/h)</dt>
            <dd>{formatUsd(sug)}</dd>
          </div>
          <div>
            <dt>Your price</dt>
            <dd>{formatUsd(priceCents)}</dd>
          </div>
          <div>
            <dt>You earn per hour</dt>
            <dd>{formatUsd(Math.round(priceCents / hours))}</dd>
          </div>
        </dl>
      )}
      <p className="small">Private. Clients see the hours and what each part is, never the value of your hour.</p>
    </div>
  );
}

function NumField({ id, label, value, onChange, step = 0.5, hint, placeholder }: { id: string; label: string; value: number | null; onChange: (n: number | null) => void; step?: number; hint?: string; placeholder?: string }) {
  return (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={value === null ? '' : value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
      />
      {hint && <span className="fhint">{hint}</span>}
    </div>
  );
}

export function ServiceEditor({ initial, notes, costs }: { initial: Service; notes: ValueNote[]; costs: CostSettings }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [s, setS] = useState(initial);
  const [price, setPrice] = useState(money(initial.priceCents));
  const dirty = !s.id || price !== money(saved.priceCents) || JSON.stringify(s) !== JSON.stringify(saved);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const priceCents = parseUsd(price);

  const set = <K extends keyof Service>(k: K, v: Service[K]) => setS((x) => ({ ...x, [k]: v }));
  const setW = <K extends keyof WorkSpec>(k: K, v: WorkSpec[K]) => setS((x) => ({ ...x, work: { ...x.work, [k]: v } }));
  const autoPhotos = Math.round(costs.photosPerHour * (s.work.coverageHours || 0));
  const toggleNote = (id: string) => set('noteIds', s.noteIds.includes(id) ? s.noteIds.filter((n) => n !== id) : [...s.noteIds, id]);
  const attached = useMemo(() => new Set(s.noteIds), [s.noteIds]);

  const save = () =>
    start(async () => {
      setError('');
      if (priceCents === null) return setError('Write the price as a number, like 295 or 0.50.');
      const r = await storeService({ ...s, id: s.id || undefined, priceCents });
      if (!r.ok) return setError(r.error);
      toast('Saved');
      setSaved(r.service);
      setS(r.service);
      setPrice(money(r.service.priceCents));
      if (!s.id) router.replace(`/studio/services/${r.service.id}`);
      else router.refresh();
    });

  const del = () =>
    start(async () => {
      const r = await removeService(s.id);
      if (!r.ok) return setError(r.error);
      router.push('/studio/services');
    });

  return (
    <div className="cols">
      <div>
        <section className="step">
          <h2>What it is</h2>
          <p>Spanish is the main language. Leave English empty and it falls back to Spanish.</p>
          <div className="fgrid">
            <div className="f">
              <label htmlFor="sgroup">Group</label>
              <select id="sgroup" value={s.group} onChange={(e) => set('group', e.target.value)}>
                {SERVICE_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.es} / {g.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="f">
              <span className="lbl">Kind</span>
              <div className="seg">
                {KINDS.map((k) => (
                  <button key={k.id} type="button" aria-pressed={s.kind === k.id} onClick={() => set('kind', k.id)}>
                    {k.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="bi">
            <div className="f">
              <label htmlFor="nes">
                <b>ES</b> Name
              </label>
              <input id="nes" maxLength={60} value={s.nameEs} onChange={(e) => set('nameEs', e.target.value)} placeholder="Clásica" />
            </div>
            <div className="f">
              <label htmlFor="nen">
                <b className="en">EN</b> Name
              </label>
              <input id="nen" maxLength={60} value={s.nameEn} onChange={(e) => set('nameEn', e.target.value)} placeholder="Falls back to Spanish" />
            </div>
            <div className="f">
              <label htmlFor="des">
                <b>ES</b> Short description
              </label>
              <textarea id="des" rows={2} maxLength={400} value={s.descEs} onChange={(e) => set('descEs', e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="den">
                <b className="en">EN</b> Short description
              </label>
              <textarea id="den" rows={2} maxLength={400} value={s.descEn} onChange={(e) => set('descEn', e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="ies">
                <b>ES</b> What it includes, one per line
              </label>
              <textarea id="ies" maxLength={1200} value={s.includesEs} onChange={(e) => set('includesEs', e.target.value)} placeholder={'5 horas de cobertura\nGalería privada en línea'} />
            </div>
            <div className="f">
              <label htmlFor="ien">
                <b className="en">EN</b> What it includes, one per line
              </label>
              <textarea id="ien" maxLength={1200} value={s.includesEn} onChange={(e) => set('includesEn', e.target.value)} placeholder={'5 hours of coverage\nPrivate online gallery'} />
            </div>
          </div>
        </section>

        <section className="step">
          <h2>Price</h2>
          <p>USD, without IVA.</p>
          <div className="fgrid">
            <div className="f">
              <label htmlFor="sprice">Price ($)</label>
              <input id="sprice" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
              {priceCents === null && <span className="fhint">Write a number, like 295 or 0.50.</span>}
            </div>
            <div className="f">
              <label htmlFor="sunit">Charged</label>
              <select id="sunit" value={s.unit} onChange={(e) => set('unit', e.target.value as PriceUnit)}>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="f wide">
              <span className="lbl">Price type</span>
              <div className="seg">
                {(['fixed', 'from'] as PriceMode[]).map((m) => (
                  <button key={m} type="button" aria-pressed={s.priceMode === m} onClick={() => set('priceMode', m)}>
                    {m === 'fixed' ? 'Fixed price' : '“From” price, typed per quote'}
                  </button>
                ))}
              </div>
              <span className="fhint">
                {s.priceMode === 'from'
                  ? 'Shown as “desde” on the site. On each quote you type the real price and a description (photobooks).'
                  : 'The same price on the site and on every quote. You can still change it on a single quote.'}
              </span>
            </div>
          </div>
        </section>

        <section className="step">
          <h2>The work behind it</h2>
          <p>Hours you spend on this service. Editing, choosing and retouching are worked out from your cost basis.</p>
          <div className="fgrid">
            <NumField id="wcov" label="Hours of coverage (on camera at the event)" value={s.work.coverageHours} onChange={(n) => setW('coverageHours', n ?? 0)} />
            <NumField id="wses" label="Hours of portrait session" value={s.work.sessionHours} onChange={(n) => setW('sessionHours', n ?? 0)} />
            <NumField id="wfix" label="Fixed hours (planning, setup, backup, delivery)" value={s.work.fixedHours} onChange={(n) => setW('fixedHours', n ?? 0)} />
            <NumField id="wext" label="Other hours" value={s.work.extraHours} onChange={(n) => setW('extraHours', n ?? 0)} />
            <NumField
              id="wedit"
              label="Edited photos"
              step={10}
              value={s.work.editedPhotos}
              placeholder={`Automatic: ${autoPhotos}`}
              hint={`Empty = ${costs.photosPerHour} per hour of coverage. An average, never promised as a number.`}
              onChange={(n) => setW('editedPhotos', n === null ? null : Math.round(n))}
            />
            <NumField id="wret" label="Retouched portraits" step={10} value={s.work.retouchedPhotos} onChange={(n) => setW('retouchedPhotos', Math.round(n ?? 0))} />
          </div>
        </section>

        <section className="step">
          <h2>“Why” notes</h2>
          <p>Shown under this service on quotes, in the client’s language. Edit them in the “Why” notes tab.</p>
          {notes.map((n) => (
            <div key={n.id} className="toggle">
              <span>
                {n.titleEs}
                <small>{n.textEs}</small>
              </span>
              <button type="button" className="sw" role="switch" aria-checked={attached.has(n.id)} aria-label={n.titleEs} onClick={() => toggleNote(n.id)} />
            </div>
          ))}
        </section>

        <section className="step">
          <h2>Where it shows</h2>
          <div className="toggle">
            <span>
              Most chosen
              <small>Marked on the site and on quotes.</small>
            </span>
            <button type="button" className="sw" role="switch" aria-checked={s.popular} aria-label="Most chosen" onClick={() => set('popular', !s.popular)} />
          </div>
          <div className="toggle">
            <span>
              Price on the public site
              <small>Off: only on quotes.</small>
            </span>
            <button type="button" className="sw" role="switch" aria-checked={s.isPublic} aria-label="Price on the public site" onClick={() => set('isPublic', !s.isPublic)} />
          </div>
          <div className="toggle">
            <span>
              Available
              <small>Off: hidden from the site and from new quotes. Old quotes keep it.</small>
            </span>
            <button type="button" className="sw" role="switch" aria-checked={s.active} aria-label="Available" onClick={() => set('active', !s.active)} />
          </div>
        </section>
      </div>

      <aside className="side">
        <WorkPanel work={s.work} priceCents={priceCents ?? 0} costs={costs} />
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {!dirty && <p className="small savedline">All changes saved</p>}
        {s.id && (
          <div className="panel">
            <h2>Delete service</h2>
            <p className="small">Quotes already made keep it.</p>
            <div className="acts">
              {confirmDel ? (
                <>
                  <button className="pill" onClick={del} disabled={pending}>
                    Delete for good
                  </button>
                  <button className="pill quiet" onClick={() => setConfirmDel(false)}>
                    Keep
                  </button>
                </>
              ) : (
                <button className="pill quiet" onClick={() => setConfirmDel(true)}>
                  Delete
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
      <SaveBar
        error={error}
        dirty={dirty}
        pending={pending}
        canSave={!!s.nameEs.trim()}
        onSave={save}
        onDiscard={s.id ? () => (setS(saved), setPrice(money(saved.priceCents)), setError('')) : undefined}
        label={s.id ? 'Save' : 'Add service'}
        note={s.id ? 'Unsaved changes' : 'New service, not saved yet'}
      />
      {Toast}
    </div>
  );
}
