'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateCosts } from '@/app/studio/sales-actions';
import { formatHours, formatUsd, parseUsd, suggestedCents, sumHours, workParts, type CostSettings } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { Card, Fields, Num, Switch, Text } from './form';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

export function CostsEditor({ initial, services }: { initial: CostSettings; services: Service[] }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [c, setC] = useState(initial);
  const [hour, setHour] = useState(String(initial.hourCents / 100));
  const dirty = hour !== String(saved.hourCents / 100) || JSON.stringify(c) !== JSON.stringify(saved);
  const [error, setError] = useState('');
  const hourCents = parseUsd(hour);
  const live: CostSettings = { ...c, hourCents: hourCents ?? c.hourCents };

  const num = (k: 'photosPerHour' | 'editSeconds' | 'retouchSeconds' | 'selectRatio' | 'depositPercent' | 'validityDays') => ({ value: c[k], onChange: (n: number | null) => setC((x) => ({ ...x, [k]: n ?? 0 })) });

  const save = () =>
    start(async () => {
      setError('');
      if (hourCents === null) return setError('Write the value of your hour as a number, like 20.');
      const r = await updateCosts(live);
      if (!r.ok) return setError(r.error);
      setC(r.costs);
      setSaved(r.costs);
      setHour(String(r.costs.hourCents / 100));
      toast('Saved');
      router.refresh();
    });

  return (
    <div className="cols">
      <div className="cards">
        <Card title="Your time" hint="Every price is hours of work × the value of your hour, rounded.">
          <Fields>
            <Text label="Value of your hour" prefix="$" inputMode="decimal" hint="Never shown to clients." value={hour} onChange={setHour} bad={hourCents === null && 'Write a number, like 20.'} />
            <Num label="Photos in each hour of coverage" suffix="photos" step={10} hint="An average, never a promise." {...num('photosPerHour')} />
            <Num label="Editing a photo" suffix="seconds" step={5} hint="Your preset adjusted by scene, and small fixes." {...num('editSeconds')} />
            <Num label="Retouching a portrait" suffix="seconds" step={5} {...num('retouchSeconds')} />
            <Num label="Choosing the best shots" suffix="hours" step={0.1} hint="For each hour on camera." {...num('selectRatio')} />
          </Fields>
        </Card>
        <Card title="New quotes" hint="What they start with. You can change both on a single quote.">
          <Fields>
            <Num label="Deposit that holds the date" suffix="%" max={100} step={5} {...num('depositPercent')} />
            <Num label="A quote stays valid" suffix="days" min={1} max={365} {...num('validityDays')} />
          </Fields>
        </Card>
        <Card title="Public site">
          <Switch label="Show “Precio de lanzamiento”" hint="A small label next to the prices on the site." on={c.launchLabel} set={(v) => setC((x) => ({ ...x, launchLabel: v }))} />
        </Card>
      </div>
      <aside className="side">
        <Card dark title="What it means" hint="Your packages with these numbers, before you save.">
          <table className="hours">
            <thead>
              <tr>
                <th>Package</th>
                <th>Hours</th>
                <th>Suggested</th>
                <th>Yours</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => {
                const h = sumHours(workParts(s.work, live));
                return (
                  <tr key={s.id}>
                    <td>{s.nameEs}</td>
                    <td className="t">{formatHours(h, 'en')}</td>
                    <td className="t">{formatUsd(suggestedCents(h, live))}</td>
                    <td className="t">{s.priceMode === 'from' && !s.priceCents ? 'Per quote' : formatUsd(s.priceCents)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </aside>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setC(saved), setHour(String(saved.hourCents / 100)), setError(''))} />
      {Toast}
    </div>
  );
}
