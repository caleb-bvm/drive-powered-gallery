/*
 * The email that carries a quote, whole: its lines with what they include, the
 * total and the deposit, in the client's language. The private link goes too
 * when the site has a public address. Pure functions only, shared with the tests.
 */
import { formatDate, formatUsd, lineTotal, quoteTotals, sendText } from './pricing.ts';
import { bi, quotePath, splitLines, type Quote } from './sales-types.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One plain address: no lists, no names, no line breaks. */
export const isEmail = (s: string) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(s);

/** An address that only opens on this computer. */
export const isLocalUrl = (url: string) => /^https?:\/\/(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\]|[^/:]*\.localhost)([:/]|$)/i.test(url);

const TEXT = {
  es: {
    hi: (n: string) => `¡Hola${n ? ` ${n}` : ''}!`,
    intro: (t: string) => `Aquí está tu cotización${t ? ` para ${t}` : ''}.`,
    total: 'Total (USD, sin IVA)',
    deposit: (n: number) => `Anticipo para apartar tu fecha (${n}%)`,
    valid: (d: string) => `Válida hasta el ${d}.`,
    see: 'Ver y aceptar la cotización',
    reply: 'Si quieres aceptarla o tienes una pregunta, responde a este correo.',
    free: 'Sin costo',
  },
  en: {
    hi: (n: string) => `Hi${n ? ` ${n}` : ''}!`,
    intro: (t: string) => `Here is your quote${t ? ` for ${t}` : ''}.`,
    total: 'Total (USD, before IVA)',
    deposit: (n: number) => `Deposit to hold your date (${n}%)`,
    valid: (d: string) => `Valid until ${d}.`,
    see: 'See and accept the quote',
    reply: 'To accept it, or if you have a question, reply to this email.',
    free: 'No charge',
  },
};

export function quoteEmail(q: Quote, siteUrl: string): { subject: string; text: string; html: string } {
  const L = q.lang;
  const t = TEXT[L];
  const url = isLocalUrl(siteUrl) ? '' : `${siteUrl}${quotePath(q.token, L)}`;
  const totals = quoteTotals(q.lines, q.depositPercent);
  const name = q.client?.name ?? '';
  const { subject } = sendText({ lang: L, clientName: name, number: q.number, title: q.title, totalCents: totals.total, validUntil: q.validUntil, depositPercent: q.depositPercent, url });

  const lines = q.lines.map((l) => {
    const cents = lineTotal(l);
    return {
      name: `${bi(l.nameEs, l.nameEn, L)}${l.qty !== 1 ? ` × ${l.qty}` : ''}`,
      price: cents === 0 ? t.free : `${cents < 0 ? '−' : ''}${formatUsd(Math.abs(cents))}`,
      details: [bi(l.descEs, l.descEn, L).trim(), ...splitLines(bi(l.includesEs, l.includesEn, L))].filter(Boolean),
    };
  });
  const sums = [[t.total, formatUsd(totals.total)], ...(totals.deposit > 0 ? [[t.deposit(q.depositPercent), formatUsd(totals.deposit)]] : [])];
  const facts = [q.number, q.eventDate && formatDate(q.eventDate, L), q.place].filter(Boolean).join(' · ');
  const valid = q.validUntil ? t.valid(formatDate(q.validUntil, L)) : '';
  const hello = `${t.hi(name.trim().split(/\s+/)[0] ?? '')} ${t.intro(q.title)}`;

  const p = (s: string, style = '') => (s ? `<p style="margin:0 0 16px;${style}">${esc(s).replace(/\n/g, '<br>')}</p>` : '');
  const cell = 'padding:12px 0;border-bottom:1px solid #d8d5cf;vertical-align:top';
  const row = (left: string, price: string, bold = false) =>
    `<tr><td style="${cell}">${left}</td><td align="right" style="${cell};white-space:nowrap;padding-left:16px${bold ? ';font-weight:bold' : ''}">${esc(price)}</td></tr>`;
  const html = `<!DOCTYPE html>
<html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f1f0ec;color:#141312;font:16px/1.5 Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 24px;font:22px Georgia,serif">Caleb's Gallery</p>
${p(hello)}
${p(q.message)}
${p(facts, 'font-size:14px;color:#5c5853')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px">
${lines.map((l) => row(`<b>${esc(l.name)}</b>${l.details.map((d) => `<br><span style="font-size:14px;color:#5c5853">${esc(d)}</span>`).join('')}`, l.price)).join('\n')}
${sums.map(([a, b], i) => row(i ? esc(a) : `<b>${esc(a)}</b>`, b, !i)).join('\n')}
</table>
${p(valid)}
${url ? `<p style="margin:0 0 24px"><a href="${esc(url)}" style="display:inline-block;background:#c9180e;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:24px">${t.see}</a></p>` : ''}
${p(t.reply)}
<p style="margin:0">Caleb</p>
</div></body></html>`;

  const text = [
    hello,
    ...(q.message ? ['', q.message] : []),
    '',
    facts,
    '',
    ...lines.flatMap((l) => [`${l.name}: ${l.price}`, ...l.details.map((d) => `  - ${d}`)]),
    '',
    ...sums.map(([a, b]) => `${a}: ${b}`),
    ...(valid ? ['', valid] : []),
    ...(url ? ['', `${t.see}: ${url}`] : []),
    '',
    t.reply,
    '',
    'Caleb',
  ].join('\n');
  return { subject, text, html };
}
