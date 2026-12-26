import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deliveryEmail, type Delivery } from '../src/lib/email/delivery.ts';
import { isEmail, isLocalUrl } from '../src/lib/email/frame.ts';
import { drawable, fit, widthOf } from '../src/lib/email/lettering.ts';
import { quoteEmail } from '../src/lib/email/quote.ts';
import { PRESETS } from '../src/lib/palette.ts';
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
  assert.ok(!html.includes('<img src=x'));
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

const contact = { phone: '+503 7000 0000', instagram: '@caleb.bvm' };
const delivery: Delivery = { lang: 'es', name: 'Sofía & Andrés', eventDate: '2026-11-14', place: 'Suchitoto', photoCount: 312, code: 'SOFI22', until: '2027-02-14', allowZip: true, note: '', palette: null };

test('the delivery carries the code, the way in and the last day', () => {
  const m = deliveryEmail(delivery, 'https://fotos.example.com', contact);
  assert.equal(m.subject, 'Tus fotografías están listas · Sofía & Andrés');
  for (const s of ['312 fotografías del 14 de noviembre de 2026, en Suchitoto', 'SOFI22', 'https://fotos.example.com/acceso#SOFI22', 'todos juntos', '14 de febrero de 2027']) assert.ok(m.text.includes(s), s);
  assert.ok(m.html.includes('href="https://fotos.example.com/acceso#SOFI22"') && m.html.includes('https://wa.me/50370000000'));
  const en = deliveryEmail({ ...delivery, lang: 'en', allowZip: false, photoCount: 1, eventDate: null, place: '' }, 'https://x.com', contact);
  assert.ok(en.text.includes('with one photograph.') && en.text.includes('https://x.com/en/access#SOFI22') && !en.text.includes('all together'));
});

test('a delivery without a public address has no link to this computer', () => {
  const m = deliveryEmail(delivery, 'http://localhost:3000', contact);
  assert.ok(!m.html.includes('localhost') && !m.text.includes('localhost') && m.text.includes('SOFI22'));
});

test('his note goes as text, in the colours of any gallery', () => {
  for (const p of PRESETS) {
    const { html } = deliveryEmail({ ...delivery, note: 'Gracias <script>\npor todo', palette: p.colors }, 'https://x.com', contact);
    assert.ok(html.includes('Gracias &lt;script&gt;<br>por todo') && html.includes(p.colors.accent) && !html.includes('undefined'), p.name);
  }
});

test('Gmail cuts messages over 102 KB', () => {
  const many = { ...quote, lines: Array.from({ length: 30 }, () => line({ nameEs: 'Clásica', includesEs: Array(8).fill('Una línea de lo que incluye el paquete').join('\n'), unitCents: 29500 })) };
  assert.ok(Buffer.byteLength(quoteEmail(many, 'https://x.com', contact).html) < 100_000);
  assert.ok(Buffer.byteLength(deliveryEmail(delivery, 'https://x.com', contact).html) < 20_000);
});

test('names are drawn to fit, whatever is written', () => {
  assert.equal(drawable('Sofía 💍 & Ñandú'), 'Sofía & Ñandú');
  assert.equal(drawable('Tomáš'), 'Tomás');
  for (const name of ['Ana', 'Sofía & Andrés', 'Valeria Guadalupe Hernández de Martínez & José Alejandro', 'W'.repeat(60), '']) {
    const t = fit(name, { width: 800, max: 2, largest: 190, smallest: 84 });
    assert.ok(t.lines.length <= 2 && t.lines.every((l) => widthOf('display', l, t.size) <= 801), name);
  }
});
