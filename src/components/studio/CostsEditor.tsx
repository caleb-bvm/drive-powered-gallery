'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateCosts } from '@/app/studio/sales-actions';
import { formatHours, formatUsd, parseUsd, suggestedCents, sumHours, workParts, type CostSettings } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { useSnack } from '@/components/m3/Snack';
import { Card, Fields, Num, Switch, Text } from './form';
import { SaveBar } from './SaveBar';
import { tried } from './tried';

export function CostsEditor({ initial, services }: { initial: CostSettings; services: Service[] }) {
  const router = useRouter();
  const toast = useSnack();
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
      const r = await tried(updateCosts(live));
      if (!r.ok) return setError(r.error);
      setC(r.costs);
      setSaved(r.costs);
      setHour(String(r.costs.hourCents / 100));
      toast('Saved');
      router.refresh();
    });

  return (
    <div className="s-cols">
      <div className="sa-duo">
        <Card title="Your time" hint="Every price is hours of work × the value of your hour, rounded." className="sa-thirds">
          <Fields>
            <Text size="s" label="Your hour" tag="dollars" prefix="$" inputMode="decimal" hint="Never shown to clients." value={hour} onChange={setHour} bad={hourCents === null && 'Write a number, like 20.'} />
            <Num label="Photos" unit="an hour" step={10} hint="An average." {...num('photosPerHour')} />
            <Num label="Editing" unit="s a photo" step={5} hint="Preset by scene, small fixes." {...num('editSeconds')} />
            <Num label="Retouching" unit="s each" step={5} {...num('retouchSeconds')} />
            <Num label="Choosing" unit="hours" step={0.1} hint="For each hour on camera." {...num('selectRatio')} />
          </Fields>
        </Card>
        <div className="s-stack">
          <Card title="New quotes" hint="What they start with. You can change both on a single quote.">
            <Fields>
              <Num label="Deposit" unit="%" hint="Holds the date." max={100} step={5} {...num('depositPercent')} />
              <Num label="Valid for" unit="days" min={1} max={365} {...num('validityDays')} />
            </Fields>
          </Card>
          <Card title="Public site">
            <Fields>
              <Switch label="Show “Precio de lanzamiento”" hint="A small label next to the prices on the site." on={c.launchLabel} set={(v) => setC((x) => ({ ...x, launchLabel: v }))} />
            </Fields>
          </Card>
        </div>
      </div>
      <aside className="s-side">
        <Card tone="high" title="What it means" hint="Your packages with these numbers, before you save.">
          <table className="s-table sa-means">
            <thead>
              <tr>
                <th>Package</th>
                <th className="s-num">Hours</th>
                <th className="s-num">Suggested</th>
                <th className="s-num">Yours</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => {
                const h = sumHours(workParts(s.work, live));
                return (
                  <tr key={s.id}>
                    <td>{s.nameEs}</td>
                    <td className="s-num">{formatHours(h, 'en')}</td>
                    <td className="s-num">{formatUsd(suggestedCents(h, live))}</td>
                    <td className="s-num">{s.priceMode === 'from' && !s.priceCents ? 'Per quote' : formatUsd(s.priceCents)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </aside>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setC(saved), setHour(String(saved.hourCents / 100)), setError(''))} />
    </div>
  );
}
