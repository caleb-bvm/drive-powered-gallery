'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { emailQuote, quoteSent, quoteStatus, removeQuote, storeQuote } from '@/app/studio/sales-actions';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import {
  formatHours,
  formatUsd,
  isExpired,
  lineTotal,
  mergeParts,
  ON_CAMERA,
  parseUsd,
  partLabel,
  quoteTotals,
  scaleParts,
  sendText,
  suggestedCents,
  sumHours,
  whatsappLink,
  type CostSettings,
  type Lang,
} from '@/lib/pricing';
import { isEmail, isLocalUrl } from '@/lib/quote-email';
import { BY_DEPARTMENT, MUNICIPALITIES, quoteFare, travelLineId, travelLinePlace, type TravelSettings } from '@/lib/travel';
import { fmt } from '@/lib/studio-format';
import { lineFromService, quotePath, type Client, type Quote, type QuoteLine, type QuoteStatus, type Service, type ValueNote } from '@/lib/sales-types';
import { useToast } from './Toast';
import { SaveBar } from './SaveBar';

/** A line while it is being edited: the price stays as typed text. */
interface Row extends QuoteLine {
  key: number;
  price: string;
  /** "From" price (photobook): the real price and a description are typed per quote. */
  fromCents: number | null;
  open: boolean;
}

let seq = 0;
const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
const toRow = (l: QuoteLine, extra: Partial<Row> = {}): Row => ({ ...l, key: ++seq, price: money(l.unitCents), fromCents: null, open: false, ...extra });

const STATUS: Record<QuoteStatus, string> = { draft: 'Draft, not sent yet', sent: 'Sent', accepted: 'Accepted', declined: 'Declined' };

export function QuoteBuilder({
  initial,
  services,
  notes,
  costs,
  travel,
  clients,
  siteUrl,
  mailReady,
}: {
  initial: Quote;
  services: Service[];
  notes: ValueNote[];
  costs: CostSettings;
  travel: TravelSettings;
  clients: Client[];
  siteUrl: string;
  /** The mailbox is set up in deploy/.env, so the Studio can send the quote itself. */
  mailReady: boolean;
}) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [dirty, setDirty] = useState(!initial.id);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmMail, setConfirmMail] = useState(false);

  const [client, setClient] = useState({
    id: initial.client?.id ?? '',
    name: initial.client?.name ?? '',
    phone: initial.client?.phone ?? '',
    email: initial.client?.email ?? '',
    lang: (initial.client?.lang ?? initial.lang) as Lang,
  });
  const [ev, setEv] = useState({
    title: initial.title,
    eventDate: initial.eventDate ?? '',
    place: initial.place,
    message: initial.message,
    validUntil: initial.validUntil ?? '',
    depositPercent: initial.depositPercent,
  });
  const [rows, setRows] = useState<Row[]>(() => initial.lines.map((l) => toRow(l)));
  const [pick, setPick] = useState('');
  // What was last saved, for Discard
  const [snap, setSnap] = useState(() => ({ client, ev, rows }));
  const discard = () => {
    setClient(snap.client);
    setEv(snap.ev);
    setRows(snap.rows);
    setError('');
    setDirty(false);
    toast('Changes discarded');
  };

  const touch = () => (setDirty(true), setConfirmMail(false));
  const setC = (patch: Partial<typeof client>) => (setClient((c) => ({ ...c, ...patch })), touch());
  const setE = (patch: Partial<typeof ev>) => (setEv((e) => ({ ...e, ...patch })), touch());
  const setRow = (key: number, patch: Partial<Row>) => (setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r))), touch());
  const move = (key: number, dir: -1 | 1) => {
    setRows((rs) => {
      const i = rs.findIndex((r) => r.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    touch();
  };

  /* ---- travel: one line, priced from its municipality and what is being quoted ---- */

  const fareFor = (place: string, rs: Row[]) =>
    quoteFare(place, rs.flatMap((r) => services.filter((s) => s.id === r.serviceId && s.kind === 'package').map((s) => s.group)), travel);
  /** After packages change, the travel price follows them unless it was typed by hand. */
  const withTravel = (before: Row[], after: Row[]) =>
    after.map((r) => {
      const place = travelLinePlace(r.serviceId);
      if (!place || parseUsd(r.price) !== fareFor(place, before)) return r;
      return { ...r, price: money(fareFor(place, after)) };
    });
  const travelRow = rows.find((r) => travelLinePlace(r.serviceId));
  const travelPlace = travelLinePlace(travelRow?.serviceId ?? null) ?? '';
  const setTravel = (id: string) => {
    setRows((rs) => {
      const rest = rs.filter((r) => !travelLinePlace(r.serviceId));
      const name = MUNICIPALITIES.find((x) => x.id === id)?.name;
      if (!name) return rest;
      const row = toRow({ kind: 'item', serviceId: travelLineId(id), nameEs: `Traslado a ${name}`, nameEn: `Travel to ${name}`, descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: fareFor(id, rest), unit: 'flat', parts: [], notes: [] });
      return [...rest, row];
    });
    touch();
  };

  const add = (id: string) => {
    setPick('');
    if (!id) return;
    if (id === '__custom')
      return (setRows((rs) => [...rs, toRow({ kind: 'item', serviceId: null, nameEs: '', nameEn: '', descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: 0, unit: 'flat', parts: [], notes: [] }, { open: true, price: '' })]), touch());
    if (id === '__discount')
      return (setRows((rs) => [...rs, toRow({ kind: 'discount', serviceId: null, nameEs: 'Descuento', nameEn: 'Discount', descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: 0, unit: 'flat', parts: [], notes: [] }, { open: true, price: '' })]), touch());
    const s = services.find((x) => x.id === id);
    if (!s) return;
    const line = lineFromService(s, notes, costs);
    const from = s.priceMode === 'from';
    setRows((rs) => withTravel(rs, [...rs, toRow(line, from ? { fromCents: s.priceCents, price: '', open: true } : {})]));
    touch();
  };

  /* ---- numbers ---------------------------------------------------------- */

  const priced = rows.map((r) => ({ r, cents: parseUsd(r.price) }));
  const bad = priced.filter(({ r, cents }) => cents === null || (r.fromCents !== null && (cents ?? 0) < r.fromCents));
  // A quote that charges travel can't also say "no travel charge"
  const freeNote = notes.find((n) => n.id === 'traslado')?.titleEs;
  const paysTravel = priced.some(({ r, cents }) => travelLinePlace(r.serviceId) && r.qty > 0 && (cents ?? 0) > 0);
  const lines: QuoteLine[] = priced.map(({ r, cents }) => {
    const { key: _k, price: _p, fromCents: _f, open: _o, ...l } = r;
    return { ...l, unitCents: cents ?? 0, notes: paysTravel ? l.notes.filter((n) => n.titleEs !== freeNote) : l.notes };
  });
  const totals = quoteTotals(lines, ev.depositPercent);
  const allParts = mergeParts(lines.filter((l) => l.kind === 'item').map((l) => scaleParts(l.parts, l.qty)));
  const hours = sumHours(allParts);
  const onCamera = sumHours(allParts.filter((p) => ON_CAMERA.has(p.key)));
  const sug = suggestedCents(hours, costs);
  // Travel pays the fuel, not the hours
  const forWork = totals.total - lines.filter((l) => travelLinePlace(l.serviceId)).reduce((sum, l) => sum + lineTotal(l), 0);

  /* ---- save and send ---------------------------------------------------- */

  const save = () =>
    start(async () => {
      setError('');
      if (bad.length) {
        const r = bad[0].r;
        return setError(r.fromCents !== null ? `Type the price of “${r.nameEs}” (from ${formatUsd(r.fromCents)}) and describe it.` : `Check the price of “${r.nameEs || 'a line'}”.`);
      }
      const res = await storeQuote({
        id: saved.id || undefined,
        client: { id: client.id || undefined, name: client.name, phone: client.phone, email: client.email, lang: client.lang },
        lang: client.lang,
        title: ev.title,
        eventDate: ev.eventDate,
        place: ev.place,
        message: ev.message,
        validUntil: ev.validUntil,
        depositPercent: ev.depositPercent,
        lines,
      });
      if (!res.ok) return setError(res.error);
      setDirty(false);
      setSnap({ client, ev, rows });
      toast(res.version > saved.version ? `Saved as version ${res.version}` : 'Saved');
      if (!saved.id) router.replace(`/studio/quotes/${res.id}`);
      else router.refresh();
      setSaved((q) => ({ ...q, id: res.id, version: res.version }));
    });

  const url = saved.token ? `${siteUrl}${quotePath(saved.token, client.lang)}` : '';
  const msg = sendText({
    lang: client.lang,
    clientName: client.name,
    number: saved.number,
    title: ev.title,
    totalCents: totals.total,
    validUntil: ev.validUntil || null,
    depositPercent: ev.depositPercent,
    url,
  });
  const sent = () =>
    start(async () => {
      const r = await quoteSent(saved.id);
      if (!r.ok) return setError(r.error);
      setSaved((q) => ({ ...q, status: q.status === 'draft' ? 'sent' : q.status, sentAt: new Date().toISOString() }));
      router.refresh();
    });
  const expired = saved.status !== 'accepted' && isExpired(ev.validUntil || null);
  const email = () =>
    start(async () => {
      setError('');
      const r = await emailQuote(saved.id);
      setConfirmMail(false);
      if (!r.ok) return setError(r.error);
      setSaved((q) => ({ ...q, status: q.status === 'draft' ? 'sent' : q.status, sentAt: new Date().toISOString() }));
      toast(`Sent to ${r.to}`);
      router.refresh();
    });
  const canMail = mailReady && !dirty && !expired && isEmail(client.email.trim());
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
      sent();
    } catch {
      toast('Copy failed. Select the link and copy it.');
    }
  };
  const status = (s: QuoteStatus) =>
    start(async () => {
      const r = await quoteStatus(saved.id, s);
      if (!r.ok) return setError(r.error);
      setSaved((q) => ({ ...q, status: s }));
      toast(STATUS[s]);
      router.refresh();
    });
  const del = () =>
    start(async () => {
      const r = await removeQuote(saved.id);
      if (!r.ok) return setError(r.error);
      router.push('/studio/quotes');
    });

  const L = client.lang;

  return (
    <div className="cols">
      <div>
        <section className="step">
          <h2>Client</h2>
          <p>Pick someone you already quoted, or write a new client. The quote goes out in their language.</p>
          <div className="fgrid">
            <div className="f wide">
              <label htmlFor="qcl">Client</label>
              <select
                id="qcl"
                value={client.id}
                onChange={(e) => {
                  const c = clients.find((x) => x.id === e.target.value);
                  setC(c ? { id: c.id, name: c.name, phone: c.phone, email: c.email, lang: c.lang } : { id: '', name: '', phone: '', email: '' });
                }}
              >
                <option value="">New client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? ` · ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="f">
              <label htmlFor="qname">Name</label>
              <input id="qname" maxLength={120} value={client.name} onChange={(e) => setC({ name: e.target.value })} placeholder="Ana Martínez" />
            </div>
            <div className="f">
              <span className="lbl">Language</span>
              <div className="seg">
                <button type="button" aria-pressed={L === 'es'} onClick={() => setC({ lang: 'es' })}>
                  Español
                </button>
                <button type="button" aria-pressed={L === 'en'} onClick={() => setC({ lang: 'en' })}>
                  English
                </button>
              </div>
            </div>
            <div className="f">
              <label htmlFor="qphone">WhatsApp</label>
              <input id="qphone" type="tel" maxLength={40} value={client.phone} onChange={(e) => setC({ phone: e.target.value })} placeholder="7000 0000" />
            </div>
            <div className="f">
              <label htmlFor="qemail">Email</label>
              <input id="qemail" type="email" maxLength={160} value={client.email} onChange={(e) => setC({ email: e.target.value })} />
            </div>
          </div>
        </section>

        <section className="step">
          <h2>Event</h2>
          <div className="fgrid">
            <div className="f wide">
              <label htmlFor="qtitle">What it is, as the client reads it</label>
              <input id="qtitle" maxLength={120} value={ev.title} onChange={(e) => setE({ title: e.target.value })} placeholder={L === 'en' ? 'Ana and Luis’s wedding' : 'Boda de Ana y Luis'} />
            </div>
            <div className="f">
              <label htmlFor="qdate">Date</label>
              <input id="qdate" type="date" value={ev.eventDate} onChange={(e) => setE({ eventDate: e.target.value })} />
            </div>
            <div className="f">
              <label htmlFor="qplace">Place</label>
              <input id="qplace" maxLength={160} value={ev.place} onChange={(e) => setE({ place: e.target.value })} />
            </div>
            <div className="f wide">
              <label htmlFor="qmuni">Municipality, for travel</label>
              <select id="qmuni" value={travelPlace} onChange={(e) => setTravel(e.target.value)}>
                <option value="">No travel line</option>
                {BY_DEPARTMENT.map((d) => (
                  <optgroup key={d.name} label={d.name}>
                    {d.places.map((m) => {
                      const cents = fareFor(m.id, rows);
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} · {cents ? formatUsd(cents) : 'free'}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
              <span className="fhint">Adds a line with the fixed fare. The free municipalities don’t apply to a quote with only portraits.</span>
            </div>
            <div className="f">
              <label htmlFor="qvalid">Valid until</label>
              <input id="qvalid" type="date" value={ev.validUntil} onChange={(e) => setE({ validUntil: e.target.value })} />
              <span className="fhint">{costs.validityDays} days by default.</span>
            </div>
            <div className="f">
              <label htmlFor="qdep">Deposit that holds the date (%)</label>
              <input id="qdep" type="number" min={0} max={100} step={5} value={ev.depositPercent} onChange={(e) => setE({ depositPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
            </div>
          </div>
        </section>

        <section className="step">
          <h2>Lines</h2>
          <p>Each line keeps its own copy of the text, price and hours. Changing your catalog later never changes this quote.</p>
          {rows.length > 0 && (
            <ol className="qlines">
              {rows.map((r, i) => {
                const cents = parseUsd(r.price);
                const h = sumHours(r.parts) * (r.qty || 0);
                const disc = r.kind === 'discount';
                const low = r.fromCents !== null && (cents === null || cents < r.fromCents);
                return (
                  <li key={r.key} className={disc ? 'disc' : undefined}>
                    <div className="qhead">
                      <div className="f qn">
                        <label htmlFor={`n-${r.key}`}>{disc ? 'Discount, with its reason' : 'Line'}</label>
                        <input id={`n-${r.key}`} maxLength={120} value={r.nameEs} onChange={(e) => setRow(r.key, { nameEs: e.target.value })} placeholder={disc ? 'Descuento por segundo evento' : 'Nombre'} />
                      </div>
                      {!disc && (
                        <div className="f qq">
                          <label htmlFor={`q-${r.key}`}>Qty</label>
                          <input id={`q-${r.key}`} type="number" min={0} step={r.unit === 'each' ? 1 : 0.5} value={r.qty} onChange={(e) => setRow(r.key, { qty: Math.max(0, Number(e.target.value) || 0) })} />
                        </div>
                      )}
                      <div className="f qp">
                        <label htmlFor={`p-${r.key}`}>{disc ? 'Amount ($)' : 'Price ($)'}</label>
                        <input id={`p-${r.key}`} inputMode="decimal" value={r.price} onChange={(e) => setRow(r.key, { price: e.target.value })} placeholder={r.fromCents !== null ? `from ${money(r.fromCents)}` : '0'} aria-invalid={cents === null || low} />
                      </div>
                      <div className="qt">{cents === null ? '—' : `${disc ? '−' : ''}${formatUsd(Math.abs(lineTotal({ kind: r.kind, qty: disc ? 1 : r.qty, unitCents: cents })))}`}</div>
                    </div>
                    <div className="qsub">
                      <span>
                        {disc ? 'Shown as its own line, so the full value stays on the page.' : h > 0 ? `${formatHours(h, 'en')} h of work` : 'No hours'}
                        {low && r.fromCents !== null && ` · Type the real price (from ${formatUsd(r.fromCents)}) and describe it below.`}
                      </span>
                      <span className="acts">
                        <button type="button" className="pill sm" onClick={() => setRow(r.key, { open: !r.open })} aria-expanded={r.open}>
                          {r.open ? 'Close text' : 'Edit text'}
                        </button>
                        <button type="button" className="ib" aria-label="Move up" disabled={i === 0} onClick={() => move(r.key, -1)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
                        </button>
                        <button type="button" className="ib" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(r.key, 1)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                        </button>
                        <button type="button" className="ib" aria-label="Remove line" onClick={() => (setRows((rs) => withTravel(rs, rs.filter((x) => x.key !== r.key))), touch())}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                      </span>
                    </div>
                    {r.open && (
                      <div className="bi qtext">
                        <div className="f">
                          <label htmlFor={`ne-${r.key}`}>
                            <b>EN</b> {disc ? 'Reason' : 'Name'}
                          </label>
                          <input id={`ne-${r.key}`} maxLength={120} value={r.nameEn} onChange={(e) => setRow(r.key, { nameEn: e.target.value })} placeholder="Falls back to Spanish" />
                        </div>
                        <div />
                        <div className="f">
                          <label htmlFor={`de-${r.key}`}>
                            <b>ES</b> Description
                          </label>
                          <textarea id={`de-${r.key}`} rows={2} maxLength={600} value={r.descEs} onChange={(e) => setRow(r.key, { descEs: e.target.value })} />
                        </div>
                        <div className="f">
                          <label htmlFor={`dn-${r.key}`}>
                            <b>EN</b> Description
                          </label>
                          <textarea id={`dn-${r.key}`} rows={2} maxLength={600} value={r.descEn} onChange={(e) => setRow(r.key, { descEn: e.target.value })} />
                        </div>
                        {!disc && (
                          <>
                            <div className="f">
                              <label htmlFor={`ie-${r.key}`}>
                                <b>ES</b> Includes, one per line
                              </label>
                              <textarea id={`ie-${r.key}`} rows={3} maxLength={1500} value={r.includesEs} onChange={(e) => setRow(r.key, { includesEs: e.target.value })} />
                            </div>
                            <div className="f">
                              <label htmlFor={`in-${r.key}`}>
                                <b>EN</b> Includes, one per line
                              </label>
                              <textarea id={`in-${r.key}`} rows={3} maxLength={1500} value={r.includesEn} onChange={(e) => setRow(r.key, { includesEn: e.target.value })} />
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <div className="f">
            <label htmlFor="qadd">Add a line</label>
            <select id="qadd" value={pick} onChange={(e) => add(e.target.value)}>
              <option value="">Choose a service…</option>
              {SERVICE_GROUPS.map((g) => {
                const list = services.filter((s) => s.group === g.id);
                return list.length ? (
                  <optgroup key={g.id} label={g.es}>
                    {list.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEs} · {s.priceMode === 'from' && !s.priceCents ? 'price per quote' : s.priceMode === 'from' ? 'desde ' : ''}
                        {s.priceMode === 'from' && !s.priceCents ? '' : formatUsd(s.priceCents)}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
              <optgroup label="Other">
                <option value="__custom">A line of my own</option>
                <option value="__discount">A discount, with its reason</option>
              </optgroup>
            </select>
          </div>
        </section>

        <section className="step">
          <h2>A note to the client</h2>
          <p>Optional, shown at the top of the quote. Write it in {L === 'en' ? 'English' : 'Spanish'}.</p>
          <div className="f">
            <textarea id="qmsg" aria-label="Note to the client" maxLength={2000} value={ev.message} onChange={(e) => setE({ message: e.target.value })} />
          </div>
        </section>
      </div>

      <aside className="side">
        <div className="panel">
          <h2>Total</h2>
          <dl className="tot">
            {totals.discount > 0 && (
              <>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatUsd(totals.subtotal)}</dd>
                </div>
                <div>
                  <dt>Discounts</dt>
                  <dd>−{formatUsd(totals.discount)}</dd>
                </div>
              </>
            )}
            <div className="big">
              <dt>Total</dt>
              <dd>{formatUsd(totals.total)}</dd>
            </div>
            <div>
              <dt>Deposit {ev.depositPercent}%</dt>
              <dd>{formatUsd(totals.deposit)}</dd>
            </div>
            <div>
              <dt>Balance</dt>
              <dd>{formatUsd(totals.balance)}</dd>
            </div>
          </dl>
          <p className="small">USD, without IVA.</p>
        </div>

        <div className="panel">
          <h2>Only you see this</h2>
          {allParts.length ? (
            <table className="hours">
              <tbody>
                {allParts.map((p) => (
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
            <p className="small">Add a package to see the hours.</p>
          )}
          {hours > 0 && (
            <dl className="priv">
              <div>
                <dt>Suggested ({formatUsd(costs.hourCents)}/h)</dt>
                <dd>{formatUsd(sug)}</dd>
              </div>
              <div>
                <dt>Difference</dt>
                <dd>
                  {forWork - sug >= 0 ? '+' : '−'}
                  {formatUsd(Math.abs(forWork - sug))}
                </dd>
              </div>
              <div>
                <dt>You earn per hour</dt>
                <dd>{formatUsd(Math.round(forWork / hours))}</dd>
              </div>
            </dl>
          )}
          {onCamera > 0 && (
            <p className="small">
              The client reads: “{L === 'en' ? `You see me for ${formatHours(onCamera, L)} hours; this job takes ${formatHours(hours, L)}.` : `Me ves ${formatHours(onCamera, L)} horas; este trabajo toma ${formatHours(hours, L)}.`}”
            </p>
          )}
        </div>

        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {saved.id && !dirty && <p className="small savedline">All changes saved</p>}

        {saved.id && saved.token && (
          <div className="panel">
            <h2>Send</h2>
            <p className="small">
              {expired ? 'Expired. Move “Valid until” forward and save to send it again.' : STATUS[saved.status]}
              {saved.sentAt && ` · last sent ${fmt(saved.sentAt)}`}
              {saved.openedAt && ` · opened ${fmt(saved.openedAt)}${saved.openCount > 1 ? `, ${saved.openCount} times` : ''}`}
            </p>
            {dirty && <p className="hint bad">Save your changes before sending.</p>}
            <input className="bsearch" readOnly value={url} aria-label="Private link" onFocus={(e) => e.currentTarget.select()} />
            <div className="acts">
              <a
                className="pill solid"
                aria-disabled={dirty}
                href={dirty ? undefined : whatsappLink(client.phone, `${msg.body}`)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dirty ? undefined : sent}
              >
                WhatsApp
              </a>
              <button type="button" className="pill" disabled={!canMail || pending || confirmMail} onClick={() => setConfirmMail(true)}>
                Email
              </button>
              <button className="pill" onClick={copy} disabled={dirty}>
                Copy link
              </button>
              <a className="pill quiet" href={quotePath(saved.token, L)} target="_blank" rel="noopener">
                See it as the client
              </a>
            </div>
            {confirmMail && (
              <div className="mailask" role="group" aria-label="Send by email">
                <p className="small">
                  Send this quote to {client.email.trim()}?
                  {isLocalUrl(siteUrl) && ' It goes complete but without the link, because this site has no public address yet (SITE_URL in deploy/.env).'}
                </p>
                <div className="acts">
                  <button type="button" className="pill solid" disabled={pending} onClick={email}>
                    {pending ? 'Sending…' : 'Send it'}
                  </button>
                  <button type="button" className="pill quiet" disabled={pending} onClick={() => setConfirmMail(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {!mailReady ? (
              <p className="small">To send by email from here, add MAIL_USER and MAIL_PASSWORD to deploy/.env.</p>
            ) : (
              !isEmail(client.email.trim()) && <p className="small">Write the client’s email above to send it by email.</p>
            )}
          </div>
        )}

        {saved.id && (
          <div className="panel">
            <h2>Answer</h2>
            <p className="small">The client can accept on their link. If they answer by WhatsApp, mark it here.</p>
            <div className="acts">
              {saved.status !== 'accepted' && (
                <button className="pill" disabled={pending} onClick={() => status('accepted')}>
                  Mark accepted
                </button>
              )}
              {saved.status !== 'declined' && (
                <button className="pill quiet" disabled={pending} onClick={() => status('declined')}>
                  Mark declined
                </button>
              )}
              {(saved.status === 'accepted' || saved.status === 'declined') && (
                <button className="pill quiet" disabled={pending} onClick={() => status('sent')}>
                  Back to waiting
                </button>
              )}
            </div>
          </div>
        )}
        {saved.id && (
          <div className="panel">
            <h2>Delete quote</h2>
            <p className="small">The client’s link stops working.</p>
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
        canSave={!!client.name.trim() && rows.length > 0}
        onSave={save}
        onDiscard={saved.id ? discard : undefined}
        label={saved.id ? (saved.sentAt ? 'Save as a new version' : 'Save') : 'Save quote'}
        note={`${saved.id ? 'Unsaved changes' : 'New quote, not saved yet'} · Total ${formatUsd(totals.total)}`}
      />
      {Toast}
    </div>
  );
}
