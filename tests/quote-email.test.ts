import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEmail, isLocalUrl, quoteEmail } from '../src/lib/quote-email.ts';
import type { Quote, QuoteLine } from '../src/lib/sales-types.ts';

const line = (x: Partial<QuoteLine>): QuoteLine => ({ kind: 'item', serviceId: null, nameEs: '', nameEn: '', descEs: '', descEn: '', includesEs: '', includesEn: '', qty: 1, unitCents: 0, unit: 'flat', parts: [], notes: [], ...x });
const quote: Quote = {
  id: 'a', number: 'Q-2026-001', token: 'tok_1234567890123456', client: { id: 'c', name: 'Ana <b>Pérez', phone: '', email: 'ana@example.com', lang: 'es', notes: '' },
  lang: 'es', status: 'draft', version: 1, title: 'Boda de Ana', eventDate: '2027-02-06', place: 'Chalchuapa', message: 'Con gusto <3', validUntil: '2027-01-08', depositPercent: 25, totalCents: 0,
  sentAt: null, openedAt: null, openCount: 0, acceptedAt: null, createdAt: '', updatedAt: '',
  lines: [
    line({ nameEs: 'Clásica', includesEs: '5 horas de cobertura\nGalería privada', unitCents: 29500 }),
    line({ nameEs: 'Traslado a Santa Ana Oeste', nameEn: 'Travel to Santa Ana Oeste', unitCents: 2000 }),
    line({ kind: 'discount', nameEs: 'Descuento', unitCents: 1500 }),
  ],
};

test('the email carries the whole quote and its link', () => {
  const m = quoteEmail(quote, 'https://fotos.example.com');
  assert.match(m.subject, /Q-2026-001/);
  for (const s of ['Clásica: $295', '- 5 horas de cobertura', 'Traslado a Santa Ana Oeste: $20', 'Descuento: −$15', 'sin IVA): $300', '(25%): $75', '8 de enero de 2027', 'https://fotos.example.com/cotizacion/tok_1234567890123456']) assert.ok(m.text.includes(s), s);
  assert.ok(m.html.includes('href="https://fotos.example.com/cotizacion/'));
});

test('text typed in the Studio is never read as HTML', () => {
  const { html } = quoteEmail({ ...quote, client: { ...quote.client!, name: '<img src=x>' } }, 'https://x.com');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('Con gusto &lt;3'));
});

test('without a public address the quote goes whole, with no link', () => {
  const m = quoteEmail({ ...quote, lang: 'en' }, 'http://localhost:3000');
  assert.ok(!m.html.includes('href') && !m.text.includes('localhost'));
  assert.ok(m.text.includes('Travel to Santa Ana Oeste: $20') && m.text.includes('reply to this email'));
});

test('addresses', () => {
  assert.ok(isEmail('ana@example.com'));
  for (const s of ['', 'ana', 'ana@x', 'a@x.com, b@x.com', 'a@x.com\nBcc: b@x.com', 'Ana <a@x.com>']) assert.ok(!isEmail(s), s);
  assert.ok(isLocalUrl('http://localhost:3000') && isLocalUrl('http://127.0.0.1') && !isLocalUrl('https://localhosts.com'));
});
