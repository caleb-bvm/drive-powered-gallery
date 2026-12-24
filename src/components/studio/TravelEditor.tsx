'use client';

import { Fragment, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateTravel } from '@/app/studio/sales-actions';
import { formatUsd, parseUsd } from '@/lib/pricing';
import { calculatedFare, DEPARTMENTS, eventFare, MUNICIPALITIES, municipalityName, type TravelSettings } from '@/lib/travel';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

/** Every field as typed text, so a half-written number is never lost. */
interface Draft {
  gallon: string;
  litres: string;
  places: Record<string, { km: string; fare: string; free: boolean }>;
}

const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
const toDraft = (t: TravelSettings): Draft => ({
  gallon: money(t.gallonCents),
  litres: String(t.litresPer100),
  places: Object.fromEntries(Object.entries(t.places).map(([id, p]) => [id, { km: String(p.km), fare: p.fareCents === null ? '' : money(p.fareCents), free: p.free }])),
});

const number = (s: string) => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : null);

/** The settings a draft stands for, and the first thing wrong with it. */
function read(d: Draft, saved: TravelSettings): { travel: TravelSettings; error: string } {
  let error = '';
  const bad = (m: string) => {
    error ||= m;
  };
  const gallonCents = parseUsd(d.gallon);
  const litresPer100 = number(d.litres);
  if (gallonCents === null) bad('Write the price of a gallon as a number, like 4.');
  if (litresPer100 === null) bad('Write the fuel use as a number, like 12.');
  const places: TravelSettings['places'] = {};
  for (const m of MUNICIPALITIES) {
    const p = d.places[m.id];
    const km = number(p.km);
    const fareCents = p.fare.trim() ? parseUsd(p.fare) : null;
    if (km === null) bad(`Check the distance to ${municipalityName(m)}.`);
    if (p.fare.trim() && fareCents === null) bad(`Check the fare of ${municipalityName(m)}.`);
    places[m.id] = { km: km ?? saved.places[m.id].km, fareCents, free: p.free };
  }
  return { travel: { gallonCents: gallonCents ?? saved.gallonCents, litresPer100: litresPer100 ?? saved.litresPer100, places }, error };
}

export function TravelEditor({ initial }: { initial: TravelSettings }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [d, setD] = useState(() => toDraft(initial));
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(saved));
  const live = read(d, saved);

  const setPlace = (id: string, patch: Partial<Draft['places'][string]>) => setD((x) => ({ ...x, places: { ...x.places, [id]: { ...x.places[id], ...patch } } }));

  const save = () =>
    start(async () => {
      setError('');
      if (live.error) return setError(live.error);
      const r = await updateTravel(live.travel);
      if (!r.ok) return setError(r.error);
      setSaved(r.travel);
      setD(toDraft(r.travel));
      toast('Saved');
      router.refresh();
    });

  return (
    <div className="travelpage">
      <section className="step">
        <h2>Fuel</h2>
        <p>Each fare is the fuel for the round trip, rounded up to a whole dollar. Change a number here and every calculated fare follows.</p>
        <div className="fgrid">
          <div className="f">
            <label htmlFor="tgal">Price of a gallon ($)</label>
            <input id="tgal" inputMode="decimal" value={d.gallon} onChange={(e) => setD((x) => ({ ...x, gallon: e.target.value }))} />
            <span className="fhint">An average, so fares stay fixed while the price moves.</span>
          </div>
          <div className="f">
            <label htmlFor="tlit">Fuel use, litres per 100 km</label>
            <input id="tlit" inputMode="decimal" value={d.litres} onChange={(e) => setD((x) => ({ ...x, litres: e.target.value }))} />
          </div>
        </div>
      </section>
      <section className="step">
        <h2>Municipalities</h2>
        <p>
          Leave “Your fare” empty to use the calculated one. “Free” means weddings, XV and events pay nothing there. Portraits keep their own zones.
        </p>
        <div className="farewrap">
          <table className="faretable">
            <thead>
              <tr>
                <th>Municipality</th>
                <th>Km, one way</th>
                <th>Calculated</th>
                <th>Your fare ($)</th>
                <th>Free</th>
                <th>Client pays</th>
              </tr>
            </thead>
            <tbody>
              {DEPARTMENTS.map((dept) => (
                <Fragment key={dept}>
                  <tr className="dept">
                    <th colSpan={6} scope="rowgroup">
                      {dept}
                    </th>
                  </tr>
                  {MUNICIPALITIES.filter((m) => m.dept === dept).map((m) => {
                    const p = d.places[m.id];
                    const name = municipalityName(m);
                    const pays = eventFare(m.id, live.travel);
                    return (
                      <tr key={m.id}>
                        <th scope="row">
                          {name}
                          <small>{m.seat}</small>
                        </th>
                        <td data-l="Km, one way">
                          <input inputMode="decimal" aria-label={`Km to ${name}`} value={p.km} aria-invalid={number(p.km) === null} onChange={(e) => setPlace(m.id, { km: e.target.value })} />
                        </td>
                        <td data-l="Calculated">{formatUsd(calculatedFare(live.travel.places[m.id].km, live.travel))}</td>
                        <td data-l="Your fare ($)">
                          <input inputMode="decimal" aria-label={`Your fare for ${name}`} value={p.fare} placeholder="—" aria-invalid={!!p.fare.trim() && parseUsd(p.fare) === null} onChange={(e) => setPlace(m.id, { fare: e.target.value })} />
                        </td>
                        <td data-l="Free">
                          <button type="button" className="sw" role="switch" aria-checked={p.free} aria-label={`Free travel to ${name}`} onClick={() => setPlace(m.id, { free: !p.free })} />
                        </td>
                        <td data-l="Client pays">
                          <b>{pays ? formatUsd(pays) : 'Free'}</b>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <SaveBar error={error} dirty={dirty} pending={pending} onSave={save} onDiscard={() => (setD(toDraft(saved)), setError(''))} />
      {Toast}
    </div>
  );
}
