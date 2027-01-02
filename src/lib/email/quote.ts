/*
 * The email that goes with a quote, short: a greeting, his note, the total and
 * the button. Everything it includes is in the PDF attached (pdf/quote-pdf.ts)
 * and on the private page, which is linked when the site has a public address.
 * Pure functions only, shared with the tests.
 */
import { formatDate, formatUsd, quoteTotals, sendText } from '../pricing.ts';
import { quotePath, type Quote } from '../sales-types.ts';
import type { SiteUi } from '../interface.ts';
import { button, CHAT, esc, frame, heading, isLocalUrl, para, plate, quoteTone, SANS, slip, type Contact, type EmailText } from './frame.ts';

const TEXT = {
  es: {
    hi: (n: string) => `¡Hola${n ? ` ${n}` : ''}!`,
    intro: 'Aquí está tu cotización. En el PDF adjunto va todo lo que incluye.',
    label: (n: string) => `Cotización ${n}`,
    date: 'Fecha',
    place: 'Lugar',
    until: 'Válida hasta',
    total: 'Total (USD, sin IVA)',
    deposit: (n: number) => `Anticipo para apartar tu fecha (${n}%)`,
    see: 'Ver y aceptar la cotización',
    reply: 'Si quieres aceptarla o tienes una pregunta, responde a este correo.',
  },
  en: {
    hi: (n: string) => `Hi${n ? ` ${n}` : ''}!`,
    intro: 'Here is your quote. The attached PDF has everything it includes.',
    label: (n: string) => `Quote ${n}`,
    date: 'Date',
    place: 'Place',
    until: 'Valid until',
    total: 'Total (USD, before IVA)',
    deposit: (n: number) => `Deposit to hold your date (${n}%)`,
    see: 'See and accept the quote',
    reply: 'To accept it, or if you have a question, reply to this email.',
  },
};

/** What the picture at the top says. */
export const quoteHead = (q: Quote) => ({ title: q.title.trim(), label: TEXT[q.lang].label(q.number) });

export function quoteEmail(q: Quote, siteUrl: string, contact: Contact = { phone: '', instagram: '' }, ui?: SiteUi): EmailText {
  const L = q.lang;
  const t = TEXT[L];
  const tone = quoteTone(ui);
  const site = isLocalUrl(siteUrl) ? '' : siteUrl;
  const url = site && `${site}${quotePath(q.token, L)}`;
  const totals = quoteTotals(q.lines, q.depositPercent);
  const name = q.client?.name ?? '';
  const { subject } = sendText({ lang: L, clientName: name, number: q.number, title: q.title, totalCents: totals.total, validUntil: q.validUntil, depositPercent: q.depositPercent, url });

  const facts = [
    [t.date, q.eventDate ? formatDate(q.eventDate, L) : ''],
    [t.place, q.place.trim()],
    [t.until, q.validUntil ? formatDate(q.validUntil, L) : ''],
  ].filter(([, v]) => v);
  const total = formatUsd(totals.total);
  const deposit = totals.deposit > 0 ? [t.deposit(q.depositPercent), formatUsd(totals.deposit)] : null;
  const hello = t.hi(name.trim().split(/\s+/)[0] ?? '');

  const table = (inner: string, gap: number) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${gap}px;border-collapse:collapse">${inner}</table>`;
  const small = `font:15px/1.5 ${SANS};color:${tone.mute}`;
  const body = [
    heading(hello, tone),
    para(t.intro, { gap: 24 }),
    slip(q.message, tone),
    facts.length &&
      table(facts.map(([k, v]) => `<tr><td valign="top" style="padding:4px 16px 4px 0;white-space:nowrap;${small}">${k}</td><td width="100%" valign="top" style="padding:4px 0;font:bold 15px/1.5 ${SANS};color:${tone.ink}">${esc(v)}</td></tr>`).join(''), 20),
    plate(
      `<span style="font-size:15px;color:${tone.plateMute}">${t.total}</span><br><span style="font-size:40px;line-height:1.2;font-weight:bold;letter-spacing:-1px;color:${tone.btn}">${total}</span>${deposit ? `<br><span style="display:inline-block;padding-top:10px;font-size:15px;color:${tone.plateInk}">${deposit[0]}: <b>${deposit[1]}</b></span>` : ''}`,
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
  return { subject, title: hello, tone, text, html: frame({ lang: L, subject, preview, topAlt: [head.title, head.label].filter(Boolean).join('. '), topHref: url || undefined, body, tone, contact, chat: CHAT[L].quote(q.number), siteUrl }) };
}
