'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateCosts } from '@/app/studio/sales-actions';
import { normalizeCosts, type CostSettings } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { useSnack } from '@/components/m3/Snack';
import { ClientSees, Effects, resultsOf, Steps, type ClientWords } from './CostsResults';
import { Card, Fields, Num, Switch, Wrong } from './form';
import { SaveBar } from './SaveBar';
import { tried } from './tried';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function CostsEditor({ initial, services: first, words, sitePrices }: { initial: CostSettings; services: Service[]; words: ClientWords; sitePrices: boolean }) {
  const router = useRouter();
  const toast = useSnack();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [c, setC] = useState(initial);
  const [services, setServices] = useState(first);
  /** Prices taken from what is suggested, not saved yet. */
  const [taken, setTaken] = useState<Record<string, number>>({});
  const [chosen, setChosen] = useState(() => (first.find((s) => s.popular && s.kind === 'package') ?? first[0])?.id ?? '');
  const [error, setError] = useState('');

  // the numbers as they would be saved
  const live = useMemo(() => normalizeCosts(c), [c]);
  const results = useMemo(() => resultsOf(services, saved, live, taken), [services, saved, live, taken]);
  const result = results.find((r) => r.service.id === chosen) ?? results[0];
  const moved = results.filter((r) => r.suggested !== r.before.suggested).length;
  const news = Object.keys(taken).length;
  const dirty = news > 0 || JSON.stringify(c) !== JSON.stringify(saved);

  const num = (k: Exclude<keyof CostSettings, 'launchLabel' | 'hourCents'>) => ({ value: c[k], onChange: (n: number | null) => setC((x) => ({ ...x, [k]: n ?? 0 })) });

  const choose = (id: string) => {
    setChosen(id);
    const sum = document.getElementById('sum');
    if (!sum) return;
    // pressed in the list, its sum may be further down
    const { top } = sum.getBoundingClientRect();
    if (top > window.innerHeight * 0.6 || top < 0) sum.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const take = (id: string, cents: number | null) =>
    setTaken(({ [id]: _, ...rest }) => (cents === null || cents === services.find((s) => s.id === id)?.priceCents ? rest : { ...rest, [id]: cents }));

  const save = () =>
    start(async () => {
      setError('');
      const r = await tried(updateCosts(live, taken));
      if (!r.ok) return setError(r.error);
      setC(r.costs);
      setSaved(r.costs);
      setServices((l) => l.map((s) => (s.id in taken ? { ...s, priceCents: taken[s.id] } : s)));
      setTaken({});
      toast(news ? `Saved, with ${count(news, 'new price', 'new prices')}` : 'Saved');
      router.refresh();
    });

  return (
    <div className="sa-costs">
      <Card className="sa-time" title="Your time" hint="Every price is hours of work × the value of your hour, rounded.">
        <Fields>
          <Num size="full" label="Your hour" prefix="$" hint="In US dollars. Never shown to clients." bad={!c.hourCents && 'Write what your hour is worth, like 20.'} value={c.hourCents / 100} onChange={(n) => setC((x) => ({ ...x, hourCents: Math.round((n ?? 0) * 100) }))} />
          <Num label="Photos" unit="an hour" step={10} hint="An average." {...num('photosPerHour')} />
          <Num label="Choosing" unit="hours" step={0.1} hint="For each hour on camera." {...num('selectRatio')} />
          <Num label="Editing" unit="s a photo" step={5} hint="Preset and small fixes." {...num('editSeconds')} />
          <Num label="Retouching" unit="s a photo" step={5} hint="On top of its editing." {...num('retouchSeconds')} />
        </Fields>
      </Card>
      <div className="s-stack">
        <Card title="New quotes" hint="What they start with. You can change both on a single quote.">
          <Fields>
            <Num label="Deposit" unit="%" hint="Holds the date." max={100} step={5} {...num('depositPercent')} />
            <Num label="Valid for" unit="days" hint="From the day you make it." min={1} max={365} {...num('validityDays')} />
          </Fields>
        </Card>
        <Card title="Public site">
          <Fields>
            <Switch label="Show “Precio de lanzamiento”" hint="A small label next to the prices on the site." on={c.launchLabel} set={(v) => setC((x) => ({ ...x, launchLabel: v }))} />
          </Fields>
        </Card>
      </div>
      {result && (
        <>
          <Effects results={results} chosen={result.service.id} onChoose={choose} hourCents={live.hourCents} />
          <Steps result={result} results={results} saved={saved} live={live} onChoose={setChosen} onTake={(cents) => take(result.service.id, cents)} />
          <ClientSees result={result} results={results} live={live} words={words} sitePrices={sitePrices} />
        </>
      )}
      {!dirty && <Wrong>{error}</Wrong>}
      <SaveBar
        error={error}
        dirty={dirty}
        pending={pending}
        canSave={c.hourCents > 0}
        note={news ? `${count(news, 'price of yours changes', 'prices of yours change')}` : moved ? `${count(moved, 'suggested price changes', 'suggested prices change')}` : undefined}
        onSave={save}
        onDiscard={() => (setC(saved), setTaken({}), setError(''))}
      />
    </div>
  );
}
