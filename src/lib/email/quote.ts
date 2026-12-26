/*
 * The email that carries a quote, whole: its lines with what they include, the
 * total and the deposit, in the client's language. The private link goes too
 * when the site has a public address. Pure functions only, shared with the tests.
 */
import { formatDate, formatUsd, lineTotal, quoteTotals, sendText } from '../pricing.ts';
import { bi, quotePath, splitLines, type Quote } from '../sales-types.ts';
import { button, esc, frame, heading, isLocalUrl, para, plate, slip, toneOf, type Contact, type EmailText } from './frame.ts';

const TEXT = {
  es: {
    hi: (n: string) => `¡Hola${n ? ` ${n}` : ''}!`,
    intro: 'Aquí está tu cotización, con todo lo que incluye.',
    label: (n: string) => `Cotización ${n}`,
    date: 'Fecha',
    place: 'Lugar',
    until: 'Válida hasta',
    total: 'Total (USD, sin IVA)',
    deposit: (n: number) => `Anticipo para apartar tu fecha (${n}%)`,
    see: 'Ver y aceptar la cotización',
    reply: 'Si quieres aceptarla o tienes una pregunta, responde a este correo.',
    free: 'Sin costo',
  },
  en: {
    hi: (n: string) => `Hi${n ? ` ${n}` : ''}!`,
    intro: 'Here is your quote, with everything it includes.',
    label: (n: string) => `Quote ${n}`,
    date: 'Date',
    place: 'Place',
    until: 'Valid until',
    total: 'Total (USD, before IVA)',
    deposit: (n: number) => `Deposit to hold your date (${n}%)`,
    see: 'See and accept the quote',
    reply: 'To accept it, or if you have a question, reply to this email.',
    free: 'No charge',
  },
};

/** What the picture at the top says. */
export const quoteHead = (q: Quote) => ({ title: q.title.trim(), label: TEXT[q.lang].label(q.number) });

export function quoteEmail(q: Quote, siteUrl: string, contact: Contact = { phone: '', instagram: '' }): EmailText {
  const L = q.lang;
  const t = TEXT[L];
  const tone = toneOf(null);
  const url = isLocalUrl(siteUrl) ? '' : `${siteUrl}${quotePath(q.token, L)}`;
  const totals = quoteTotals(q.lines, q.depositPercent);
  const name = q.client?.name ?? '';
  const { subject } = sendText({ lang: L, clientName: name, number: q.number, title: q.title, totalCents: totals.total, validUntil: q.validUntil, depositPercent: q.depositPercent, url });

  const rows = q.lines.map((l) => {
    const cents = lineTotal(l);
    return {
      name: `${bi(l.nameEs, l.nameEn, L)}${l.qty !== 1 ? ` × ${l.qty}` : ''}`,
      price: cents === 0 ? t.free : `${cents < 0 ? '−' : ''}${formatUsd(Math.abs(cents))}`,
      desc: bi(l.descEs, l.descEn, L).trim(),
      has: splitLines(bi(l.includesEs, l.includesEn, L)),
    };
  });
  const facts = [
    [t.date, q.eventDate ? formatDate(q.eventDate, L) : ''],
    [t.place, q.place.trim()],
    [t.until, q.validUntil ? formatDate(q.validUntil, L) : ''],
  ].filter(([, v]) => v);
  const total = formatUsd(totals.total);
  const deposit = totals.deposit > 0 ? [t.deposit(q.depositPercent), formatUsd(totals.deposit)] : null;
  const hello = t.hi(name.trim().split(/\s+/)[0] ?? '');

  const table = (inner: string, gap: number) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${gap}px;border-collapse:collapse">${inner}</table>`;
  const small = `font:15px/1.5 Arial,Helvetica,sans-serif;color:${tone.mute}`;
  const body = [
    heading(hello, tone),
    para(t.intro, { gap: 24 }),
    slip(q.message, tone),
    facts.length &&
      table(facts.map(([k, v]) => `<tr><td valign="top" style="padding:4px 16px 4px 0;white-space:nowrap;${small}">${k}</td><td width="100%" valign="top" style="padding:4px 0;font:bold 15px/1.5 Arial,Helvetica,sans-serif;color:${tone.ink}">${esc(v)}</td></tr>`).join(''), 20),
    table(
      rows
        .map((r) => {
          const more = [r.desc && `<div style="padding-top:4px;${small}">${esc(r.desc).replace(/\n/g, '<br>')}</div>`, ...r.has.map((h) => `<div style="padding-top:4px;${small}">${esc(h)}</div>`)].filter(Boolean).join('');
          const edge = `border-top:1px solid ${tone.line}`;
          return `<tr><td valign="top" style="${edge};padding:16px 0;font:bold 17px/1.4 Arial,Helvetica,sans-serif;color:${tone.ink}">${esc(r.name)}${more}</td><td valign="top" align="right" style="${edge};padding:16px 0 16px 18px;white-space:nowrap;font:bold 17px/1.4 Arial,Helvetica,sans-serif;color:${tone.ink}">${esc(r.price)}</td></tr>`;
        })
        .join('\n'),
      12,
    ),
    plate(
      `<span style="font-size:15px;color:${tone.plateMute}">${t.total}</span><br><span style="font-size:40px;line-height:1.2;font-weight:bold;letter-spacing:-1px;color:${tone.plateInk}">${total}</span>${deposit ? `<br><span style="display:inline-block;padding-top:10px;font-size:15px;color:${tone.plateInk}">${deposit[0]}: <b>${deposit[1]}</b></span>` : ''}`,
      tone,
    ),
    url && button(url, t.see, tone),
    para(t.reply, { gap: 24 }),
  ]
    .filter(Boolean)
    .join('\n');

  const text = [
    `${hello} ${t.intro}`,
    ...(q.message.trim() ? ['', q.message.trim()] : []),
    '',
    [q.title.trim(), t.label(q.number)].filter(Boolean).join('. '),
    ...facts.map(([k, v]) => `${k}: ${v}`),
    '',
    ...rows.flatMap((r) => [`${r.name}: ${r.price}`, ...[r.desc, ...r.has].filter(Boolean).map((d) => `  - ${d}`)]),
    '',
    `${t.total}: ${total}`,
    ...(deposit ? [deposit.join(': ')] : []),
    ...(url ? ['', `${t.see}: ${url}`] : []),
    '',
    t.reply,
    '',
    'Caleb',
  ].join('\n');

  const head = quoteHead(q);
  const preview = [`${t.total}: ${total}`, facts.find(([k]) => k === t.until)?.join(' ')].filter(Boolean).join('. ');
  return { subject, text, html: frame({ lang: L, subject, preview, topAlt: [head.title, head.label].filter(Boolean).join('. '), topHref: url || undefined, body, tone, contact }) };
}
