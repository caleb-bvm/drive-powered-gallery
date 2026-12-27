'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateTravel } from '@/app/studio/sales-actions';
import { parseUsd } from '@/lib/pricing';
import { BY_DEPARTMENT, MUNICIPALITIES, type TravelSettings } from '@/lib/travel';
import { Card } from './form';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

/** Fares as typed text, so a half-written number is never lost. */
type Draft = Record<string, string>;

const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
const toDraft = (t: TravelSettings): Draft => Object.fromEntries(Object.entries(t).map(([id, p]) => [id, money(p.cents)]));

export function TravelEditor({ initial }: { initial: TravelSettings }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [d, setD] = useState(() => toDraft(initial));
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(saved));
  const set = (id: string, fare: string) => setD((x) => ({ ...x, [id]: fare }));

  const save = () =>
    start(async () => {
      setError('');
      const bad = MUNICIPALITIES.find((x) => parseUsd(d[x.id]) === null);
      if (bad) return setError(`Write the fare of ${bad.name} as a number, like 20.`);
      const r = await updateTravel(Object.fromEntries(MUNICIPALITIES.map((x) => [x.id, { cents: parseUsd(d[x.id])! }])));
      if (!r.ok) return setError(r.error);
      setSaved(r.travel);
      setD(toDraft(r.travel));
      toast('Saved');
      router.refresh();
    });

  return (
    <div className="cards">
      <Card title="Fares" hint="Every service pays the same fare. Write 0 where travel is free.">
        <div className="fares">
          {BY_DEPARTMENT.map((dept) => (
            <table key={dept.name} className="faretable">
              <caption>{dept.name}</caption>
              <tbody>
                {dept.places.map(({ id, name, part }) => {
                  const cents = parseUsd(d[id]);
                  return (
                    <tr key={id}>
                      <th scope="row">
                        {part}
                        {cents === 0 && <span className="small"> · free</span>}
                      </th>
                      <td>
                        <span className={`affix${cents === 0 ? ' free' : ''}`}>
                          <span aria-hidden="true">$</span>
                          <input inputMode="decimal" aria-label={`Fare for ${name}`} value={d[id]} aria-invalid={cents === null} onFocus={(e) => e.currentTarget.select()} onChange={(e) => set(id, e.target.value)} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
        </div>
      </Card>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setD(toDraft(saved)), setError(''))} />
      {Toast}
    </div>
  );
}
