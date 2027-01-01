'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { quoteSent, quoteStatus, removeQuote, storeQuote } from '@/app/studio/sales-actions';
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
import { isEmail, isLocalUrl } from '@/lib/email/frame';
import { BY_DEPARTMENT, MUNICIPALITIES, fareOf, travelLineId, travelLinePlace, type TravelSettings } from '@/lib/travel';
import { fmt } from '@/lib/studio-format';
import { lineFromService, quotePath, type Client, type Quote, type QuoteLine, type QuoteStatus, type Service, type ValueNote } from '@/lib/sales-types';
import { MailComposer } from './MailComposer';
import { AddServices } from './AddServices';
import { SymAdd, SymKeyboardArrowDown, SymKeyboardArrowUp } from '@/components/m3/icons';
import { Area, Both, Card, Choice, Confirm, Count, Fields, LANGS, Num, Pick, Text, Wrong } from './form';
import { IconClose } from '@/components/icons';
import { useSnack } from '@/components/m3/Snack';
import { SaveBar } from './SaveBar';

/** A line while it is being edited: the price stays as typed text. */
interface Row extends QuoteLine {
  key: number;
  price: string;
  /** "From" price (photobook): the real price and a description are typed per quote. */
  fromCents: number | null;
  open: boolean;
}

/** Keys of the lines added here. Those already in the quote count down from -1, so the server and the browser agree. */
let seq = 0;
const money = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
const toRow = (l: QuoteLine, extra: Partial<Row> = {}): Row => ({ ...l, key: ++seq, price: money(l.unitCents), fromCents: null, open: false, ...extra });

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const STATUS: Record<QuoteStatus, string> = { draft: 'Draft, not sent yet', sent: 'Sent', accepted: 'Accepted', declined: 'Declined' };

export function QuoteBuilder({
  initial,
  services,
  notes,
  costs,
  travel,
  clients,
  siteUrl,
}: {
  initial: Quote;
  services: Service[];
  notes: ValueNote[];
  costs: CostSettings;
  travel: TravelSettings;
  clients: Client[];
  siteUrl: string;
}) {
  const router = useRouter();
  const toast = useSnack();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(initial);
  const [dirty, setDirty] = useState(!initial.id);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [mailing, setMailing] = useState(false);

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
  const [rows, setRows] = useState<Row[]>(() => initial.lines.map((l, i) => toRow(l, { key: -1 - i })));
  const [adding, setAdding] = useState(false);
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

  const touch = () => setDirty(true);
  const setC = (patch: Partial<typeof client>) => (setClient((c) => ({ ...c, ...patch })), touch());
  /* saved clients whose name has what is typed; choosing one is always up to him, as two people can share a name */
  const typed = plain(client.name.trim());
  const alike = client.id ? [] : clients.filter((x) => plain(x.name).includes(typed)).slice(0, typed ? 6 : 4);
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

  /* ---- travel: one line, priced from its municipality ---- */

  const travelRow = rows.find((r) => travelLinePlace(r.serviceId));
  const travelPlace = travelLinePlace(travelRow?.serviceId ?? null) ?? '';
  const setTravel = (id: string) => {
    setRows((rs) => {
      const rest = rs.filter((r) => !travelLinePlace(r.serviceId));
      const name = MUNICIPALITIES.find((x) => x.id === id)?.name;
      if (!name) return rest;
      const row = toRow({ kind: 'item', serviceId: travelLineId(id), nameEs: `Traslado a ${name}`, nameEn: `Travel to ${name}`, descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: fareOf(id, travel), unit: 'flat', parts: [], notes: [] });
      return [...rest, row];
    });
    touch();
  };

  const blank = { serviceId: null, descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: 0, unit: 'flat', parts: [], notes: [] } as const;
  const addRow = (row: Row) => (setRows((rs) => [...rs, row]), touch());
  const addOwn = () => addRow(toRow({ ...blank, parts: [], notes: [], kind: 'item', nameEs: '', nameEn: '' }, { open: true, price: '' }));
  const addDiscount = () => addRow(toRow({ ...blank, parts: [], notes: [], kind: 'discount', nameEs: 'Descuento', nameEn: 'Discount' }, { price: '' }));
  const add = (chosen: Service[]) => {
    const more = chosen.map((s) => toRow(lineFromService(s, notes, costs), s.priceMode === 'from' ? { fromCents: s.priceCents, price: '', open: true } : {}));
    setRows((rs) => [...rs, ...more]);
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
  const emailed = (to: string) => {
    setMailing(false);
    setSaved((q) => ({ ...q, status: q.status === 'draft' ? 'sent' : q.status, sentAt: new Date().toISOString() }));
    // the address typed for a client who had none is saved with them
    if (!isEmail(client.email.trim())) {
      setClient((c) => ({ ...c, email: to }));
      setSnap((x) => ({ ...x, client: { ...x.client, email: to } }));
    }
    toast(`Sent to ${to}`);
    router.refresh();
  };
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
      <div className="cards">
        <Card
          title="Client"
          aside={
            client.id && (
              <button type="button" className="copy" onClick={() => setC({ id: '', name: '', phone: '', email: '' })}>
                Someone else
              </button>
            )
          }
        >
          <Fields>
            <Text label="Name" size="l" tag={client.id ? 'saved client' : undefined} autoComplete="off" maxLength={120} value={client.name} onChange={(name) => setC({ name })} eg="Ana Martínez" />
            <Choice label="Language of the quote" options={LANGS} value={L} onChange={(lang) => setC({ lang })} />
            <Text label="WhatsApp" type="tel" maxLength={40} value={client.phone} onChange={(phone) => setC({ phone })} eg="7000 0000" />
            <Text label="Email" type="email" maxLength={160} value={client.email} onChange={(email) => setC({ email })} eg="ana@gmail.com" />
          </Fields>
          {alike.length > 0 && (
            <div className="known">
              <span className="small">Already saved:</span>
              {alike.map((c) => (
                <button key={c.id} type="button" className="chip" onClick={() => setC({ id: c.id, name: c.name, phone: c.phone, email: c.email, lang: c.lang })}>
                  {c.name}
                  {(c.phone || c.email) && <em>{c.phone || c.email}</em>}
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card title="Event">
          <Fields>
            <Text size="l" label="What it is, as the client reads it" maxLength={120} value={ev.title} onChange={(title) => setE({ title })} eg={L === 'en' ? 'Ana and Luis’s wedding' : 'Boda de Ana y Luis'} />
            <Text size="s" label="Date" type="date" value={ev.eventDate} onChange={(eventDate) => setE({ eventDate })} />
            <Text id="qplace" label="Place" maxLength={160} value={ev.place} onChange={(place) => setE({ place })} eg="Hacienda Los Mangos" />
            <Pick label="Travel to" hint="Adds a line with its fixed fare." value={travelPlace} onChange={setTravel}>
              <option value="">No travel line</option>
              {BY_DEPARTMENT.map((d) => (
                <optgroup key={d.name} label={d.name}>
                  {d.places.map((m) => {
                    const cents = fareOf(m.id, travel);
                    return (
                      <option key={m.id} value={m.id}>
                        {m.name} · {cents ? formatUsd(cents) : 'free'}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </Pick>
          </Fields>
        </Card>

        <Card title="Lines" hint="Each keeps its own text and price: changing a service later never changes this quote.">
          {rows.length > 0 && (
            <ol className="qlines">
              {rows.map((r, i) => {
                const cents = parseUsd(r.price);
                const h = sumHours(r.parts) * (r.qty || 0);
                const disc = r.kind === 'discount';
                const low = r.fromCents !== null && (cents === null || cents < r.fromCents);
                const set = (patch: Partial<Row>) => setRow(r.key, patch);
                return (
                  <li key={r.key} className={disc ? 'disc' : undefined}>
                    <div className="qtop">
                      <span className="small">
                        {i + 1}. {disc ? 'Discount' : h > 0 ? `${formatHours(h, 'en')} h of work` : travelLinePlace(r.serviceId) ? 'Travel' : 'No hours'}
                      </span>
                      <span className="acts">
                        <button type="button" className="ib" aria-label="Move up" disabled={i === 0} onClick={() => move(r.key, -1)}>
                          <SymKeyboardArrowUp />
                        </button>
                        <button type="button" className="ib" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(r.key, 1)}>
                          <SymKeyboardArrowDown />
                        </button>
                        <button type="button" className="ib" aria-label="Remove line" onClick={() => (setRows((rs) => rs.filter((x) => x.key !== r.key)), touch())}>
                          <IconClose />
                        </button>
                      </span>
                    </div>
                    <Fields>
                      <Both label={disc ? 'Reason' : 'Name'} maxLength={120} eg={disc ? 'Descuento por segundo evento' : 'Hora extra de cobertura'} v={{ es: r.nameEs, en: r.nameEn }} on={(v) => set({ nameEs: v.es, nameEn: v.en })} />
                      <Text
                        size="s"
                        label={disc ? 'Amount' : 'Price'}
                        prefix="$"
                        inputMode="decimal"
                        value={r.price}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(price) => set({ price })}
                        placeholder={r.fromCents !== null ? `from ${money(r.fromCents)}` : '0'}
                        bad={low ? `From ${formatUsd(r.fromCents!)}: type the real price.` : cents === null && r.price !== '' && 'Write a number.'}
                      />
                      {!disc && <Num label="Quantity" step={r.unit === 'each' ? 1 : 0.5} value={r.qty} onChange={(n) => set({ qty: n ?? 0 })} />}
                      <div className="f s sumcell">
                        <button type="button" className="copy" onClick={() => set({ open: !r.open })} aria-expanded={r.open}>
                          {r.open ? 'Close text' : 'Edit text'}
                        </button>
                        <output>{cents === null ? '—' : `${disc ? '−' : ''}${formatUsd(Math.abs(lineTotal({ kind: r.kind, qty: disc ? 1 : r.qty, unitCents: cents })))}`}</output>
                      </div>
                      {r.open && (
                      <>
                        <Both label="Description" area eg="Cobertura de la ceremonia y la recepción." maxLength={600} v={{ es: r.descEs, en: r.descEn }} on={(v) => set({ descEs: v.es, descEn: v.en })} />
                        {!disc && <Both label="What it includes" hint="One thing on each line." area maxLength={1500} v={{ es: r.includesEs, en: r.includesEn }} on={(v) => set({ includesEs: v.es, includesEn: v.en })} />}
                      </>
                      )}
                    </Fields>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="acts">
            <button type="button" className={rows.length ? 'pill' : 'pill solid'} onClick={() => setAdding(true)}>
              <SymAdd />
              Add services
            </button>
            <button type="button" className="pill quiet" onClick={addOwn}>
              A line of my own
            </button>
            <button type="button" className="pill quiet" onClick={addDiscount}>
              Discount
            </button>
          </div>
          {adding && <AddServices services={services} onAdd={add} onClose={() => setAdding(false)} />}
        </Card>

        <Card title="Terms and note">
          <Fields>
            <Text label="Valid until" type="date" hint={`${costs.validityDays} days by default.`} value={ev.validUntil} onChange={(validUntil) => setE({ validUntil })} />
            <Num size="m" label="Deposit" hint="Holds the date." unit="%" max={100} step={5} value={ev.depositPercent} onChange={(n) => setE({ depositPercent: n ?? 0 })} />
            <Area label="Note to the client" tag={`optional, in ${L === 'en' ? 'English' : 'Spanish'}`} eg={L === 'en' ? 'Thank you for thinking of me for your day.' : 'Gracias por pensar en mí para su día.'} maxLength={2000} value={ev.message} onChange={(message) => setE({ message })} />
          </Fields>
        </Card>
      </div>

      <aside className="side">
        <section className="card dark">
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
              <dd>
                <Count value={totals.total} format={formatUsd} />
              </dd>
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
          <p className="small">In US dollars, without IVA.</p>
        </section>

        {!dirty && <Wrong>{error}</Wrong>}

        {saved.id && saved.token && (
          <Card title="Send">
            <p className="small">
              {expired ? 'Expired. Move “Valid until” forward and save to send it again.' : STATUS[saved.status]}
              {saved.sentAt && ` · last sent ${fmt(saved.sentAt)}`}
              {saved.openedAt && ` · opened ${fmt(saved.openedAt)}${saved.openCount > 1 ? `, ${saved.openCount} times` : ''}`}
            </p>
            {dirty && <p className="fhint bad">Save your changes before sending.</p>}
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
              <button type="button" className="pill" disabled={dirty || expired || pending} onClick={() => setMailing(true)}>
                Email
              </button>
              <button className="pill" onClick={copy} disabled={dirty}>
                Copy link
              </button>
              <a className="pill" aria-disabled={dirty} href={dirty ? undefined : `/api/studio/quotes/${saved.id}/pdf?download`} download={dirty ? undefined : ''}>
                Download PDF
              </a>
              <a className="pill quiet" href={quotePath(saved.token, L)} target="_blank" rel="noopener">
                See it as the client
              </a>
            </div>
            {isLocalUrl(siteUrl) && <p className="small">This site has no public address yet, so the email goes with the PDF but without a link.</p>}
            {mailing && <MailComposer target={{ kind: 'quote', id: saved.id }} to={client.email.trim()} onClose={() => setMailing(false)} onSent={emailed} />}
          </Card>
        )}

        {saved.id && (
          <Card title="Answer" hint="The client can accept on their link. If they answer by WhatsApp, mark it here.">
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
          </Card>
        )}
        <Card tone="high" title="Only you see this">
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
        </Card>

        {saved.id && (
          <Card title="Delete quote" hint="The client’s link stops working.">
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
        canSave={!!client.name.trim() && rows.length > 0}
        onSave={save}
        onDiscard={saved.id ? discard : undefined}
        label={saved.id ? (saved.sentAt ? 'Save as a new version' : 'Save') : 'Save quote'}
        note={`${saved.id ? 'Unsaved changes' : 'New quote, not saved yet'} · Total ${formatUsd(totals.total)}`}
      />
    </div>
  );
}
