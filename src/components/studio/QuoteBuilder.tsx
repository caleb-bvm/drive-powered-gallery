'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BACK } from '@/components/m3/Page';
import { quoteSent, quoteStatus, removeQuote, storeQuote } from '@/app/studio/sales-actions';
import {
  formatHours,
  formatUsd,
  isExpired,
  lineTotal,
  mergeParts,
  ON_CAMERA,
  parseUsd,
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
import { SymAdd, SymContentCopy, SymMail, SymOpenInNew, SymPercent, SymPictureAsPdf, SymWhatsapp } from '@/components/m3/icons';
import { useSnack } from '@/components/m3/Snack';
import { DeleteRow } from './DeleteRow';
import { plain } from './Find';
import { Area, Card, Choice, Count, Fields, LANGS, Num, Pick, Seg, State, Text, Wrong } from './form';
import { HoursCard, Sums } from './HoursCard';
import { isBad, money, QuoteLines, type Row } from './QuoteLines';
import { SaveBar } from './SaveBar';
import { tried } from './tried';

/** Keys of the lines added here. Those already in the quote count down from -1, so the server and the browser agree. */
let seq = 0;
const toRow = (l: QuoteLine, extra: Partial<Row> = {}): Row => ({ ...l, key: ++seq, price: money(l.unitCents), fromCents: null, open: false, ...extra });

const STATUS: Record<QuoteStatus, { name: string; is: 'on' | 'warn' | 'off' }> = {
  draft: { name: 'Draft, not sent yet', is: 'off' },
  sent: { name: 'Waiting for an answer', is: 'warn' },
  accepted: { name: 'Accepted', is: 'on' },
  declined: { name: 'Declined', is: 'off' },
};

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
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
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

  const touch = () => (setDirty(true), setError(''));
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
  const addDiscount = () => addRow(toRow({ ...blank, parts: [], notes: [], kind: 'discount', nameEs: 'Descuento', nameEn: 'Discount' }, { open: true, price: '' }));
  const add = (chosen: Service[]) => {
    const more = chosen.map((s) => toRow(lineFromService(s, notes, costs), s.priceMode === 'from' ? { fromCents: s.priceCents, price: '', open: true } : {}));
    setRows((rs) => [...rs, ...more]);
    touch();
  };

  /* ---- numbers ---------------------------------------------------------- */

  const priced = rows.map((r) => ({ r, cents: parseUsd(r.price) }));
  const bad = rows.find(isBad);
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
      if (bad) {
        // on a phone its price is inside it
        setRow(bad.key, { open: true });
        return setError(bad.fromCents !== null ? `Type the price of “${bad.nameEs}”${bad.fromCents ? ` (from ${formatUsd(bad.fromCents)})` : ''} and describe it.` : `Check the price of “${bad.nameEs || 'a line'}”.`);
      }
      const input = {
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
      };
      const res = await tried(storeQuote(input));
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
      const r = await tried(quoteSent(saved.id));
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
      const r = await tried(quoteStatus(saved.id, s));
      if (!r.ok) return setError(r.error);
      setSaved((q) => ({ ...q, status: s }));
      toast(STATUS[s].name);
      router.refresh();
    });
  const del = () =>
    start(async () => {
      const r = await tried(removeQuote(saved.id));
      if (!r.ok) return setError(r.error);
      router.push('/studio/quotes', { transitionTypes: BACK });
    });

  const L = client.lang;

  const opened = saved.openedAt ? `Opened ${fmt(saved.openedAt)}${saved.openCount > 1 ? `, ${saved.openCount} times` : ''}` : saved.sentAt && 'Not opened yet';

  return (
    <div className={`sa-quote${saved.id ? ' saved' : ''}`}>
      {saved.id && saved.token && (
        <Card className="sa-send">
          <div className="sa-status">
            <State is={expired ? 'bad' : STATUS[saved.status].is}>{expired ? 'Expired' : STATUS[saved.status].name}</State>
            <p className="t-body-m muted">{[saved.sentAt && `Last sent ${fmt(saved.sentAt)}`, opened].filter(Boolean).join('. ')}</p>
          </div>
          <div className="sa-answer" role="group" aria-labelledby="q-answer">
            <p id="q-answer" className="t-body-m muted">
              The client can accept on their link. If they answer by WhatsApp, mark it here.
            </p>
            <Seg
              value={saved.status}
              onChange={(s) => s !== saved.status && !pending && status(s)}
              options={[...(saved.status === 'draft' ? [] : [{ id: 'sent' as const, name: 'Waiting' }]), { id: 'accepted' as const, name: 'Accepted' }, { id: 'declined' as const, name: 'Declined' }]}
            />
          </div>
          <Fields>
            <Text
              size="full"
              label="Private link"
              readOnly
              value={url}
              onChange={() => {}}
              onFocus={(e) => e.currentTarget.select()}
              after={
                <button type="button" className="m-btn tonal xs m-state" disabled={dirty} onClick={copy}>
                  <SymContentCopy />
                  Copy link
                </button>
              }
            />
          </Fields>
          <div className="sa-ways">
            <a className="m-btn m-state" aria-disabled={dirty || undefined} href={dirty ? undefined : whatsappLink(client.phone, `${msg.body}`)} target="_blank" rel="noopener noreferrer" onClick={dirty ? undefined : sent}>
              <SymWhatsapp />
              WhatsApp
            </a>
            <button type="button" className="m-btn tonal m-state" disabled={dirty || expired || pending} onClick={() => setMailing(true)}>
              <SymMail />
              Email
            </button>
            <a className="m-btn outlined m-state" aria-disabled={dirty || undefined} href={dirty ? undefined : `/api/studio/quotes/${saved.id}/pdf?download`} download={dirty ? undefined : ''}>
              <SymPictureAsPdf />
              Download PDF
            </a>
            <a className="m-btn outlined m-state" href={quotePath(saved.token, L)} target="_blank" rel="noopener">
              <SymOpenInNew />
              See it as client
            </a>
          </div>
          {(dirty || expired || isLocalUrl(siteUrl)) && (
            <p className="t-body-m muted sa-notice">
              {dirty ? 'Save your changes before sending.' : expired ? 'Move “Valid until” forward and save to send it again.' : 'This site has no public address yet, so the email goes with the PDF but without a link.'}
            </p>
          )}
          {mailing && <MailComposer target={{ kind: 'quote', id: saved.id }} to={client.email.trim()} onClose={() => setMailing(false)} onSent={emailed} />}
        </Card>
      )}

      <div className="sa-main">
        <Card
          title="Client"
          aside={
            client.id && (
              <button type="button" className="m-btn text m-state" onClick={() => setC({ id: '', name: '', phone: '', email: '' })}>
                Someone else
              </button>
            )
          }
        >
          <Fields>
            <Text label="Name" size="l" tag={client.id ? 'saved client' : undefined} autoComplete="off" maxLength={120} value={client.name} onChange={(name) => setC({ name })} eg="Ana Martínez" />
            <Choice label="Language of the quote" options={LANGS} value={L} onChange={(lang) => setC({ lang })} />
            <Text size="l" label="WhatsApp" type="tel" maxLength={40} value={client.phone} onChange={(phone) => setC({ phone })} eg="7000 0000" />
            <Text size="l" label="Email" type="email" maxLength={160} value={client.email} onChange={(email) => setC({ email })} eg="ana@gmail.com" />
          </Fields>
          {alike.length > 0 && (
            <div className="sa-known">
              <h3 className="t-title-s em">Already saved</h3>
              <div className="m-chips s-chips">
                {alike.map((c) => (
                  <button key={c.id} type="button" className="m-chip m-state" onClick={() => setC({ id: c.id, name: c.name, phone: c.phone, email: c.email, lang: c.lang })}>
                    {c.name}
                    {(c.phone || c.email) && <small>{c.phone || c.email}</small>}
                  </button>
                ))}
              </div>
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

        <Card className="sa-linescard" title="Lines" hint="Each keeps its own text and price: changing a service later never changes this quote.">
          {rows.length > 0 && <QuoteLines rows={rows} lang={L} onChange={setRow} onMove={move} onRemove={(key) => (setRows((rs) => rs.filter((x) => x.key !== key)), touch())} />}
          <div className="sa-add">
            <button type="button" className={rows.length ? 'm-btn tonal m-state' : 'm-btn m-state'} onClick={() => setAdding(true)}>
              <SymAdd />
              Add services
            </button>
            <button type="button" className="m-btn outlined m-state" onClick={addOwn}>
              <SymAdd />
              A line of my own
            </button>
            <button type="button" className="m-btn outlined m-state" onClick={addDiscount}>
              <SymPercent />
              Discount
            </button>
          </div>
          {adding && <AddServices services={services} onAdd={add} onClose={() => setAdding(false)} />}
        </Card>

        <Card title="Terms and note">
          <Fields>
            <Text size="s" label="Valid until" type="date" hint={`${costs.validityDays} days by default.`} value={ev.validUntil} onChange={(validUntil) => setE({ validUntil })} />
            <Num label="Deposit" hint="Holds the date." unit="%" max={100} step={5} value={ev.depositPercent} onChange={(n) => setE({ depositPercent: n ?? 0 })} />
            <Area label="Note to the client" tag={`optional, in ${L === 'en' ? 'English' : 'Spanish'}`} eg={L === 'en' ? 'Thank you for thinking of me for your day.' : 'Gracias por pensar en mí para su día.'} maxLength={2000} value={ev.message} onChange={(message) => setE({ message })} />
          </Fields>
        </Card>
      </div>

      <aside className="s-side sa-aside">
        <Card tone="primary" className="sa-total">
          <p>
            <span className="t-title-m em">Total</span>
            <output className="t-display-s em">
              <Count value={totals.total} format={formatUsd} />
            </output>
          </p>
          <Sums
            rows={[
              ...(totals.discount > 0
                ? ([
                    ['Subtotal', formatUsd(totals.subtotal)],
                    ['Discounts', `−${formatUsd(totals.discount)}`],
                  ] as [string, string][])
                : []),
              [`Deposit ${ev.depositPercent}%`, formatUsd(totals.deposit)],
              ['Balance', formatUsd(totals.balance)],
            ]}
          />
          <p className="t-body-s muted">In US dollars, without IVA.</p>
        </Card>
        {!dirty && <Wrong>{error}</Wrong>}
        <HoursCard
          parts={allParts}
          empty="Add a package to see the hours."
          rows={[
            [`Suggested (${formatUsd(costs.hourCents)}/h)`, formatUsd(sug)],
            ['Difference', `${forWork - sug >= 0 ? '+' : '−'}${formatUsd(Math.abs(forWork - sug))}`],
            ['You earn per hour', formatUsd(Math.round(forWork / hours))],
          ]}
        >
          {onCamera > 0 && (
            <p className="t-body-s muted">
              The client reads: “{L === 'en' ? `You see me for ${formatHours(onCamera, L)} hours; this job takes ${formatHours(hours, L)}.` : `Me ves ${formatHours(onCamera, L)} horas; este trabajo toma ${formatHours(hours, L)}.`}”
            </p>
          )}
        </HoursCard>
      </aside>

      {saved.id && <DeleteRow label="Delete quote" hint="The client’s link stops working." pending={pending} onDelete={del} />}

      <SaveBar
        error={error}
        dirty={dirty}
        pending={pending}
        canSave={!!client.name.trim() && rows.length > 0}
        onSave={save}
        onDiscard={saved.id ? discard : undefined}
        label={saved.sentAt ? `Save version ${saved.version + 1}` : 'Save'}
        note={`Total ${formatUsd(totals.total)}${!client.name.trim() ? '. Write the client’s name to save it' : !rows.length ? '. Add a line to save it' : ''}`}
      />
    </div>
  );
}
