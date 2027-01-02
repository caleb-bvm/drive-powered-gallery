import './app-imports.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Delivery } from '../src/lib/email/delivery.ts';
import type { Tone } from '../src/lib/email/frame.ts';
import { drawable, fit, widthOf } from '../src/lib/email/lettering.ts';
import { readLinkToken } from '../src/lib/gallery-link.ts';
import { PALETTES, STYLES } from '../src/lib/interface.ts';
import { contrast, PRESETS, type Palette } from '../src/lib/palette.ts';
import type { Quote, QuoteLine } from '../src/lib/sales-types.ts';

const { deliveryChat, deliveryEmail, reminderEmail } = await import('../src/lib/email/delivery.ts');
const { galleryTone, isEmail, isLocalUrl, quoteTone } = await import('../src/lib/email/frame.ts');
const { quoteEmail } = await import('../src/lib/email/quote.ts');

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

test('the email of a quote is short: the total, the PDF and its link', () => {
  const m = quoteEmail(quote, 'https://fotos.example.com');
  assert.match(m.subject, /Q-2026-001/);
  for (const s of ['PDF adjunto', 'sin IVA): $300', '(25%): $75', '8 de enero de 2027', 'https://fotos.example.com/quote/tok_1234567890123456']) assert.ok(m.text.includes(s), s);
  assert.ok(m.html.includes('href="https://fotos.example.com/quote/'));
  assert.ok(!m.text.includes('horas de cobertura'));
});

test('text typed in the Studio is never read as HTML', () => {
  const { html } = quoteEmail({ ...quote, client: { ...quote.client!, name: '<img src=x>' } }, 'https://x.com');
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('Con gusto &lt;3'));
});

test('without a public address the quote goes with no link', () => {
  const m = quoteEmail({ ...quote, lang: 'en' }, 'http://localhost:3000');
  assert.ok(!m.html.includes('href') && !m.text.includes('localhost'));
  assert.ok(m.text.includes('attached PDF') && m.text.includes('reply to this email'));
});

test('addresses', () => {
  assert.ok(isEmail('ana@example.com'));
  for (const s of ['', 'ana', 'ana@x', 'a@x.com, b@x.com', 'a@x.com\nBcc: b@x.com', 'Ana <a@x.com>']) assert.ok(!isEmail(s), s);
  assert.ok(isLocalUrl('http://localhost:3000') && isLocalUrl('http://127.0.0.1') && !isLocalUrl('https://localhosts.com'));
});

const contact = { phone: '+503 7000 0000', instagram: '@caleb.bvm' };
const delivery: Delivery = { lang: 'es', name: 'Sofía & Andrés', eventDate: '2026-11-14', place: 'Suchitoto', photoCount: 312, code: 'SOFI22', link: null, until: '2027-02-14', allowZip: true, note: '', palette: null };

test('the delivery carries the code, the way in and the last day', () => {
  const m = deliveryEmail(delivery, 'https://fotos.example.com', contact);
  assert.equal(m.subject, 'Tus fotografías están listas · Sofía & Andrés');
  for (const s of ['312 fotografías del 14 de noviembre de 2026, en Suchitoto', 'SOFI22', 'https://fotos.example.com/access#SOFI22', 'todos juntos', '14 de febrero de 2027']) assert.ok(m.text.includes(s), s);
  assert.ok(m.html.includes('href="https://fotos.example.com/access#SOFI22"') && m.html.includes('https://wa.me/50370000000?text=%C2%A1Hola%2C%20Caleb!'));
  const en = deliveryEmail({ ...delivery, lang: 'en', allowZip: false, photoCount: 1, eventDate: null, place: '' }, 'https://x.com', contact);
  assert.ok(en.text.includes('with one photograph.') && en.text.includes('https://x.com/en/access#SOFI22') && !en.text.includes('all together'));
});

test('with its link on, the button opens the gallery and the code stays in sight', () => {
  const link = `abc_DEF-1234.${'0a'.repeat(16)}`;
  for (const m of [deliveryEmail({ ...delivery, link }, 'https://fotos.example.com', contact), reminderEmail({ ...delivery, link }, 'https://fotos.example.com', contact)]) {
    assert.ok(m.html.includes(`href="https://fotos.example.com/access#${link}"`) && m.text.includes(`https://fotos.example.com/access#${link}`));
    assert.ok(m.html.includes('SOFI22') && m.text.includes('SOFI22') && !m.html.includes('#SOFI22'));
    assert.ok(m.html.indexOf('Abrir mi galería') < m.html.indexOf('SOFI22'));
  }
  const chat = deliveryChat({ ...delivery, link }, 'https://fotos.example.com');
  assert.ok(chat.includes(`/access#${link}\n`) && chat.includes('SOFI22') && chat.includes('14 de febrero de 2027'));
  assert.ok(deliveryChat({ ...delivery, link, lang: 'en' }, 'https://x.com').includes(`https://x.com/en/access#${link}`));
});

test('a link is told apart from a code', () => {
  assert.deepEqual(readLinkToken(`abc_DEF-1234.${'0a'.repeat(16)}`), { albumId: 'abc_DEF-1234', sig: '0a'.repeat(16) });
  for (const s of ['', 'SOFI22', 'abc_DEF-1234', `abc_DEF-1234.${'0a'.repeat(15)}`, `abc_DEF-1234.${'0A'.repeat(16)}`, `../x.${'0a'.repeat(16)}`]) assert.equal(readLinkToken(s), null, s);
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

test('nothing a mail program would throw away: no address inside a style, and none of this computer', () => {
  for (const p of PRESETS) {
    const { html } = deliveryEmail({ ...delivery, note: 'Gracias', palette: p.colors }, 'https://x.com', contact);
    assert.ok(![...html.matchAll(/style="([^"]*)"/g)].some(([, s]) => s.includes('url(')), p.name);
    assert.ok(html.includes('https://x.com/fonts/flex-400.ttf'));
  }
  assert.ok(!reminderEmail(delivery, 'http://localhost:3000', contact).html.includes('/fonts/'));
});

test('Gmail cuts messages over 102 KB', () => {
  assert.ok(Buffer.byteLength(quoteEmail({ ...quote, message: 'ñ'.repeat(2000) }, 'https://x.com', contact).html) < 100_000);
  assert.ok(quoteEmail(quote, 'https://x.com', contact).html.includes(encodeURIComponent(`Te escribo por la cotización ${quote.number}.`)));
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

test('everything in an email can be read, whatever the four colours', () => {
  const ok = (t: Tone, name: string) => {
    for (const [ink, bg, min] of [['ink', 'body', 4.5], ['mute', 'body', 4.5], ['slipInk', 'slip', 4.5], ['plateInk', 'plate', 4.5], ['plateMute', 'plate', 4.5], ['btnInk', 'btn', 4.5], ['artInk', 'art', 4.5]] as const)
      assert.ok(contrast(t[ink], t[bg]) >= min, `${name}: ${ink} ${t[ink]} on ${bg} ${t[bg]} is ${contrast(t[ink], t[bg]).toFixed(2)}`);
  };
  for (const { name, color } of PALETTES) for (const style of STYLES) for (const look of ['standard', 'high'] as const) ok(quoteTone({ color, style, contrast: look }), `quote in ${name}, ${style}`);
  ok(galleryTone(null), 'original');
  for (const p of PRESETS) ok(galleryTone(p.colors), p.name);
  const steps = ['00', '66', 'aa', 'ff'];
  const all = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  for (const accent of all)
    for (const ground of all.filter((_, i) => i % 5 === 0))
      for (const paper of all.filter((_, i) => i % 7 === 0)) {
        const p: Palette = { ground, paper, accent, second: '#ffffff' };
        const t = galleryTone(p);
        ok(t, JSON.stringify(p));
        assert.ok(contrast(t.btn, t.body) >= 3 && contrast(t.plate, t.body) >= 1.6, `${JSON.stringify(p)}: the button and the code stand out`);
      }
});

test('the reminder says when it closes and how to get in', () => {
  const m = reminderEmail(delivery, 'https://fotos.example.com', contact);
  assert.equal(m.subject, '¿Ya guardaste tus fotografías? · Sofía & Andrés');
  for (const s of ['14 de febrero de 2027', 'SOFI22', 'https://fotos.example.com/access#SOFI22', 'más tiempo']) assert.ok(m.text.includes(s) && (s.startsWith('https') || m.html.includes(s)), s);
  assert.match(reminderEmail({ ...delivery, lang: 'en' }, 'https://x.com', contact).text, /need more time/);
});
