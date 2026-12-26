'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateCosts } from '@/app/studio/sales-actions';
import { formatHours, formatUsd, parseUsd, suggestedCents, sumHours, workParts, type CostSettings } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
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

  const num = (k: keyof CostSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setC((x) => ({ ...x, [k]: e.target.value === '' ? 0 : Number(e.target.value) }));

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
      <div>
        <section className="step">
          <h2>Your time</h2>
          <p>Every price is hours of work × the value of your hour, rounded.</p>
          <div className="fgrid">
            <div className="f">
              <label htmlFor="chour">Value of your hour ($)</label>
              <input id="chour" inputMode="decimal" value={hour} onChange={(e) => setHour(e.target.value)} />
              <span className="fhint">Never shown to clients.</span>
            </div>
            <div className="f">
              <label htmlFor="cpph">Photos per hour of coverage, on average</label>
              <input id="cpph" type="number" min={0} step={10} value={c.photosPerHour} onChange={num('photosPerHour')} />
              <span className="fhint">Used for the “about N photos” lines. An average, never a promise.</span>
            </div>
            <div className="f">
              <label htmlFor="cedit">Editing, seconds per photo</label>
              <input id="cedit" type="number" min={0} step={5} value={c.editSeconds} onChange={num('editSeconds')} />
              <span className="fhint">Your preset adjusted per scene, synced, small fixes.</span>
            </div>
            <div className="f">
              <label htmlFor="cret">Retouching, seconds per portrait</label>
              <input id="cret" type="number" min={0} step={5} value={c.retouchSeconds} onChange={num('retouchSeconds')} />
            </div>
            <div className="f">
              <label htmlFor="csel">Choosing the best shots, hours per hour on camera</label>
              <input id="csel" type="number" min={0} step={0.1} value={c.selectRatio} onChange={num('selectRatio')} />
            </div>
          </div>
        </section>
        <section className="step">
          <h2>Quotes</h2>
          <p>Defaults for every new quote. You can change both on a single quote.</p>
          <div className="fgrid">
            <div className="f">
              <label htmlFor="cdep">Deposit that holds the date (%)</label>
              <input id="cdep" type="number" min={0} max={100} step={5} value={c.depositPercent} onChange={num('depositPercent')} />
            </div>
            <div className="f">
              <label htmlFor="cval">Days a quote stays valid</label>
              <input id="cval" type="number" min={1} max={365} value={c.validityDays} onChange={num('validityDays')} />
            </div>
          </div>
        </section>
        <section className="step">
          <h2>Public site</h2>
          <div className="toggle">
            <span>
              Show “Precio de lanzamiento”
              <small>A small label next to the prices on the site. Still to decide; off for now.</small>
            </span>
            <button type="button" className="sw" role="switch" aria-checked={c.launchLabel} aria-label="Show launch price label" onClick={() => setC((x) => ({ ...x, launchLabel: !x.launchLabel }))} />
          </div>
        </section>
      </div>
      <aside className="side">
        <div className="panel dark">
          <h2>What it means</h2>
          <p className="small">Packages with these numbers, before you save.</p>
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
        </div>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {!dirty && <p className="small savedline">All changes saved</p>}
      </aside>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setC(saved), setHour(String(saved.hourCents / 100)), setError(''))} />
      {Toast}
    </div>
  );
}
