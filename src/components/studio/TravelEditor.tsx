'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateTravel } from '@/app/studio/sales-actions';
import { parseUsd } from '@/lib/pricing';
import { BY_DEPARTMENT, MUNICIPALITIES, type TravelSettings } from '@/lib/travel';
import { useSnack } from '@/components/m3/Snack';
import { Find, matches } from './Find';
import { Card, Fields, Text } from './form';
import { money } from './QuoteLines';
import { SaveBar } from './SaveBar';
import { tried } from './tried';

/** Fares as typed text, so a half-written number is never lost. */
type Draft = Record<string, string>;

const toDraft = (t: TravelSettings): Draft => Object.fromEntries(Object.entries(t).map(([id, p]) => [id, money(p.cents)]));

export function TravelEditor({ initial }: { initial: TravelSettings }) {
  const router = useRouter();
  const toast = useSnack();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [d, setD] = useState(() => toDraft(initial));
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(saved));
  const shown = BY_DEPARTMENT.map((dept) => ({ ...dept, places: dept.places.filter((p) => matches(q, p.name, dept.name)) })).filter((dept) => dept.places.length);

  const save = () =>
    start(async () => {
      setError('');
      const bad = MUNICIPALITIES.find((x) => parseUsd(d[x.id]) === null);
      if (bad) return setError(`Write the fare of ${bad.name} as a number, like 20.`);
      const r = await tried(updateTravel(Object.fromEntries(MUNICIPALITIES.map((x) => [x.id, { cents: parseUsd(d[x.id])! }]))));
      if (!r.ok) return setError(r.error);
      setSaved(r.travel);
      setD(toDraft(r.travel));
      toast('Saved');
      router.refresh();
    });

  return (
    <>
      <div className="s-bar">
        <Find value={q} onChange={setQ} label="Department or municipality" />
      </div>
      <Card title="Fares" hint="Every service pays the same fare. Write 0 where travel is free.">
        {shown.length ? (
          <div className="sa-fares">
            {shown.map((dept) => (
              <section key={dept.name} aria-label={dept.name}>
                <Fields label={dept.name}>
                  {dept.places.map(({ id, name, part }) => {
                    const cents = parseUsd(d[id]);
                    return <Text key={id} label={part} tag={cents === 0 ? 'free' : undefined} prefix="$" inputMode="decimal" autoComplete="off" aria-label={`Fare for ${name}`} value={d[id]} bad={cents === null && 'A number.'} onFocus={(e) => e.currentTarget.select()} onChange={(fare) => setD((x) => ({ ...x, [id]: fare }))} />;
                  })}
                </Fields>
              </section>
            ))}
          </div>
        ) : (
          <p className="t-body-l muted">No municipality has that name.</p>
        )}
      </Card>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setD(toDraft(saved)), setError(''))} />
    </>
  );
}
