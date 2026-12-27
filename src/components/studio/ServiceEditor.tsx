'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeService, storeService } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS, type PriceMode, type PriceUnit, type ServiceKind } from '@/lib/catalog-seed';
import { formatHours, formatUsd, parseUsd, partLabel, suggestedCents, sumHours, workParts, type CostSettings, type WorkSpec } from '@/lib/pricing';
import type { Bi } from '@/lib/content-types';
import type { Service, ValueNote } from '@/lib/sales-types';
import { Both, Card, Choice, Confirm, Fields, Num, Pick, Switch, Text, Wrong } from './form';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

const KINDS: { id: ServiceKind; name: string }[] = [
  { id: 'package', name: 'Package' },
  { id: 'addon', name: 'Add-on' },
  { id: 'print', name: 'Print' },
  { id: 'other', name: 'Other' },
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
    <Card dark title="Only you see this">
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
    </Card>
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

  /** A text of the service in both languages. */
  const bi = (k: 'name' | 'desc' | 'includes') => ({
    v: { es: s[`${k}Es`], en: s[`${k}En`] },
    on: (v: Bi) => setS((x) => ({ ...x, [`${k}Es`]: v.es, [`${k}En`]: v.en })),
  });

  return (
    <div className="cols">
      <div className="cards">
        <Card title="What it is">
          <Both label="Name" maxLength={60} placeholder="Clásica" {...bi('name')} />
          <Fields>
            <Pick label="Group" value={s.group} onChange={(v) => set('group', v)}>
              {SERVICE_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.es} / {g.en}
                </option>
              ))}
            </Pick>
            <Choice label="Kind" options={KINDS} value={s.kind} onChange={(k) => set('kind', k)} />
          </Fields>
          <Both label="Short description" area maxLength={400} {...bi('desc')} />
          <Both label="What it includes" hint="One thing on each line." area maxLength={1200} placeholder={'5 horas de cobertura\nGalería privada en línea'} {...bi('includes')} />
        </Card>

        <Card title="Price" hint="In US dollars, without IVA.">
          <Fields>
            <Text label="Price" prefix="$" inputMode="decimal" value={price} onChange={setPrice} bad={priceCents === null && 'Write a number, like 295 or 0.50.'} />
            <Pick label="Charged" value={s.unit} onChange={(v) => set('unit', v as PriceUnit)}>
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </Pick>
            <Choice
              wide
              label="Type of price"
              hint={s.priceMode === 'from' ? 'On each quote you type the real price and a description, as for photobooks.' : 'The same on every quote. You can still change it on a single one.'}
              options={[
                { id: 'fixed', name: 'Fixed' },
                { id: 'from', name: '“From”, typed on each quote' },
              ]}
              value={s.priceMode}
              onChange={(m: PriceMode) => set('priceMode', m)}
            />
          </Fields>
        </Card>

        <Card title="The work behind it" hint="Editing, choosing and retouching are worked out from your cost basis.">
          <Fields>
            <Num label="Coverage" hint="On camera at the event." suffix="hours" step={0.5} value={s.work.coverageHours} onChange={(n) => setW('coverageHours', n ?? 0)} />
            <Num label="Portrait session" suffix="hours" step={0.5} value={s.work.sessionHours} onChange={(n) => setW('sessionHours', n ?? 0)} />
            <Num label="Fixed work" hint="Planning, setup, backup and delivery." suffix="hours" step={0.5} value={s.work.fixedHours} onChange={(n) => setW('fixedHours', n ?? 0)} />
            <Num label="Other work" suffix="hours" step={0.5} value={s.work.extraHours} onChange={(n) => setW('extraHours', n ?? 0)} />
            <Num
              label="Edited photos"
              suffix="photos"
              step={10}
              value={s.work.editedPhotos}
              placeholder={`Automatic: ${autoPhotos}`}
              hint={`Empty: ${costs.photosPerHour} for each hour of coverage.`}
              onChange={(n) => setW('editedPhotos', n === null ? null : Math.round(n))}
            />
            <Num label="Retouched portraits" suffix="photos" step={10} value={s.work.retouchedPhotos} onChange={(n) => setW('retouchedPhotos', Math.round(n ?? 0))} />
          </Fields>
        </Card>

        <Card title="“Why” notes" hint="Shown under this service on quotes, in the client’s language.">
          <div>
            {notes.map((n) => (
              <Switch key={n.id} label={n.titleEs} hint={n.textEs} on={attached.has(n.id)} set={() => toggleNote(n.id)} />
            ))}
            {!notes.length && <p className="small">No notes yet. Write them in the “Why” notes tab.</p>}
          </div>
        </Card>

        <Card title="Where it shows">
          <div>
            <Switch label="Most chosen" hint="Marked on the site and on quotes." on={s.popular} set={(v) => set('popular', v)} />
            <Switch label="Price on the public site" hint="Off: only on quotes." on={s.isPublic} set={(v) => set('isPublic', v)} />
            <Switch label="Available" hint="Off: hidden from the site and from new quotes. Old quotes keep it." on={s.active} set={(v) => set('active', v)} />
          </div>
        </Card>
      </div>

      <aside className="side">
        <WorkPanel work={s.work} priceCents={priceCents ?? 0} costs={costs} />
        {!dirty && <Wrong>{error}</Wrong>}
        {s.id && (
          <Card title="Delete service" hint="Quotes already made keep it.">
            {confirmDel ? (
              <Confirm yes="Delete it" pending={pending} onYes={del} onNo={() => setConfirmDel(false)}>
                <p>This can’t be undone.</p>
              </Confirm>
            ) : (
              <div className="acts">
                <button type="button" className="pill quiet" onClick={() => setConfirmDel(true)}>
                  Delete
                </button>
              </div>
            )}
          </Card>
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
        note={s.id ? 'Unsaved changes' : s.nameEs.trim() ? 'New service, not saved yet' : 'Write its name to save it'}
      />
      {Toast}
    </div>
  );
}
