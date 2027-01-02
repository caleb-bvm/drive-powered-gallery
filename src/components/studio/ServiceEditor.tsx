'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BACK } from '@/components/m3/Page';
import { removeService, storeService } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS, type PriceMode, type PriceUnit, type ServiceKind } from '@/lib/catalog-seed';
import { formatUsd, parseUsd, suggestedCents, sumHours, workParts, type CostSettings, type WorkSpec } from '@/lib/pricing';
import type { Bi } from '@/lib/content-types';
import type { Service, ValueNote } from '@/lib/sales-types';
import { useSnack } from '@/components/m3/Snack';
import { DeleteRow } from './DeleteRow';
import { Both, Card, Choice, Fields, Num, Pick, Switch, Text, Wrong } from './form';
import { HoursCard } from './HoursCard';
import { money } from './QuoteLines';
import { SaveBar } from './SaveBar';
import { tried } from './tried';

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

export function ServiceEditor({ initial, notes, costs }: { initial: Service; notes: ValueNote[]; costs: CostSettings }) {
  const router = useRouter();
  const toast = useSnack();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [s, setS] = useState(initial);
  const [price, setPrice] = useState(money(initial.priceCents));
  const dirty = price !== money(saved.priceCents) || JSON.stringify(s) !== JSON.stringify(saved);
  const [error, setError] = useState('');
  const priceCents = parseUsd(price);
  const parts = workParts(s.work, costs);
  const hours = sumHours(parts);

  const set = <K extends keyof Service>(k: K, v: Service[K]) => setS((x) => ({ ...x, [k]: v }));
  const setW = <K extends keyof WorkSpec>(k: K, v: WorkSpec[K]) => setS((x) => ({ ...x, work: { ...x.work, [k]: v } }));
  const autoPhotos = Math.round(costs.photosPerHour * (s.work.coverageHours || 0));
  const toggleNote = (id: string) => set('noteIds', s.noteIds.includes(id) ? s.noteIds.filter((n) => n !== id) : [...s.noteIds, id]);
  const attached = useMemo(() => new Set(s.noteIds), [s.noteIds]);

  const save = () =>
    start(async () => {
      setError('');
      if (priceCents === null) return setError('Write the price as a number, like 295 or 0.50.');
      const r = await tried(storeService({ ...s, id: s.id || undefined, priceCents }));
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
      const r = await tried(removeService(s.id));
      if (!r.ok) return setError(r.error);
      router.push('/studio/services', { transitionTypes: BACK });
    });

  /** A text of the service in both languages. */
  const bi = (k: 'name' | 'desc' | 'includes') => ({
    v: { es: s[`${k}Es`], en: s[`${k}En`] },
    on: (v: Bi) => setS((x) => ({ ...x, [`${k}Es`]: v.es, [`${k}En`]: v.en })),
  });

  return (
    <div className="s-cols">
      <div className="sa-duo">
        <div className="s-stack">
          <Card title="What it is">
            <Fields>
              <Both label="Name" maxLength={60} eg="Clásica" {...bi('name')} />
              <Pick label="Group" value={s.group} onChange={(v) => set('group', v)}>
                {SERVICE_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.es} / {g.en}
                  </option>
                ))}
              </Pick>
              <Choice label="Kind" options={KINDS} value={s.kind} onChange={(k) => set('kind', k)} />
              <Both label="Short description" area maxLength={400} eg="Para bodas de un solo lugar, de la ceremonia al primer baile." {...bi('desc')} />
              <Both label="What it includes" hint="One thing on each line." area maxLength={1200} eg={'5 horas de cobertura\nGalería privada en línea'} {...bi('includes')} />
            </Fields>
          </Card>

          <Card title="Price" hint="In US dollars, without IVA.">
            <Fields>
              <Text size="s" label="Price" prefix="$" inputMode="decimal" value={price} onFocus={(e) => e.currentTarget.select()} onChange={setPrice} bad={priceCents === null && 'Write a number, like 295 or 0.50.'} />
              <Pick size="s" label="Charged" value={s.unit} onChange={(v) => set('unit', v as PriceUnit)}>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </Pick>
              <Choice
                size="l"
                label="Type of price"
                hint={s.priceMode === 'from' ? 'You type the real price on each quote.' : 'The same on every quote, unless you change it there.'}
                options={[
                  { id: 'fixed', name: 'Fixed' },
                  { id: 'from', name: '“From”, per quote' },
                ]}
                value={s.priceMode}
                onChange={(m: PriceMode) => set('priceMode', m)}
              />
            </Fields>
          </Card>

          <Card title="Where it shows">
            <Fields>
              <Switch size="m" label="Most chosen" hint="Marked on the site and on quotes." on={s.popular} set={(v) => set('popular', v)} />
              <Switch size="m" label="Price on the public site" hint="Off: only on quotes." on={s.isPublic} set={(v) => set('isPublic', v)} />
              <Switch size="m" label="Available" hint="Off: only old quotes keep it." on={s.active} set={(v) => set('active', v)} />
            </Fields>
          </Card>
        </div>
        <div className="s-stack">
          <Card title="The work behind it" hint="Editing, choosing and retouching are worked out from your cost basis." className="sa-thirds">
            <Fields>
              <Num label="Coverage" hint="On camera." unit="hours" step={0.5} value={s.work.coverageHours} onChange={(n) => setW('coverageHours', n ?? 0)} />
              <Num label="Session" unit="hours" step={0.5} value={s.work.sessionHours} onChange={(n) => setW('sessionHours', n ?? 0)} />
              <Num label="Fixed work" hint="Planning, backup, delivery." unit="hours" step={0.5} value={s.work.fixedHours} onChange={(n) => setW('fixedHours', n ?? 0)} />
              <Num label="Other work" unit="hours" step={0.5} value={s.work.extraHours} onChange={(n) => setW('extraHours', n ?? 0)} />
              <Num
                label="Edited"
                unit="photos"
                step={10}
                value={s.work.editedPhotos}
                placeholder={String(autoPhotos)}
                hint={`${s.work.editedPhotos === null ? 'Automatic' : 'Empty'}: ${costs.photosPerHour} an hour.`}
                onChange={(n) => setW('editedPhotos', n === null ? null : Math.round(n))}
              />
              <Num label="Retouched" unit="photos" step={10} value={s.work.retouchedPhotos} onChange={(n) => setW('retouchedPhotos', Math.round(n ?? 0))} />
            </Fields>
          </Card>

          <Card title="“Why” notes" hint="Shown under this service on quotes, in the client’s language.">
            {!notes.length && <p className="t-body-m muted">No notes yet. Write them in the “Why” notes tab.</p>}
            <Fields>
              {notes.map((n) => (
                <Switch key={n.id} label={n.titleEs} hint={n.textEs} on={attached.has(n.id)} set={() => toggleNote(n.id)} />
              ))}
            </Fields>
          </Card>
        </div>
      </div>

      <aside className="s-side">
        <HoursCard
          parts={parts}
          empty="No work entered. Prints and items without hours show only their price."
          rows={[
            [`Suggested (${formatUsd(costs.hourCents)}/h)`, formatUsd(suggestedCents(hours, costs))],
            ['Your price', formatUsd(priceCents ?? 0)],
            ['You earn per hour', formatUsd(Math.round((priceCents ?? 0) / hours))],
          ]}
        >
          <p className="t-body-s muted">Private. Clients see the hours and what each part is, never the value of your hour.</p>
        </HoursCard>
        {!dirty && <Wrong>{error}</Wrong>}
        {s.id && <DeleteRow label="Delete service" hint="Quotes already made keep it." pending={pending} onDelete={del} />}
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
    </div>
  );
}
