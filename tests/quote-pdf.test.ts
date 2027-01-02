import './app-imports.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Quote, QuoteLine } from '../src/lib/sales-types.ts';

const { quotePdf, quotePdfName } = await import('../src/lib/pdf/quote-pdf.ts');
const { CHAT } = await import('../src/lib/email/frame.ts');

const line = (x: Partial<QuoteLine>): QuoteLine => ({ kind: 'item', serviceId: null, nameEs: 'Clásica', nameEn: 'Classic', descEs: '', descEn: '', includesEs: '5 horas\nGalería privada', includesEn: '', qty: 1, unitCents: 29500, unit: 'flat', parts: [], notes: [], ...x });
const quote: Quote = {
  id: 'a', number: 'Q-2026-001', token: 'tok_1234567890123456', client: { id: 'c', name: 'Ana Pérez', phone: '', email: '', lang: 'es', notes: '' }, lang: 'es', status: 'draft', version: 1,
  title: 'Boda de Ana', eventDate: '2027-02-06', place: 'Chalchuapa', message: '', validUntil: '2027-01-08', depositPercent: 25, totalCents: 0, sentAt: null, openedAt: null, openCount: 0, acceptedAt: null, createdAt: '', updatedAt: '',
  lines: [line({})],
};
const contact = { phone: '7000 0000', instagram: '@caleb.bvm' };
const pages = (b: Buffer) => (b.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

test('a quote becomes a PDF of one page, with its link only when there is one', async () => {
  const b = await quotePdf(quote, { url: 'https://x.com/quote/abc', contact });
  assert.equal(b.subarray(0, 5).toString(), '%PDF-');
  assert.equal(pages(b), 1);
  assert.ok(b.toString('latin1').includes('https://x.com/quote/abc'));
  assert.ok(!(await quotePdf(quote, { url: '', contact })).toString('latin1').includes('x.com'));
  assert.ok(b.toString('latin1').includes(`wa.me/50370000000?text=${encodeURIComponent(CHAT.es.quote(quote.number))}`));
});

test('anything typed in the Studio fits, over as many pages as it takes', async () => {
  const long = 'Una línea larga de lo que incluye este paquete, con muchos detalles. '.repeat(8);
  const parts = [{ key: 'coverage' as const, hours: 5 }, { key: 'edit' as const, hours: 9, count: 300 }];
  const note = { titleEs: 'Respaldo', titleEn: '', textEs: long, textEn: '' };
  const lines = Array.from({ length: 14 }, () => line({ descEs: long, includesEs: Array(9).fill(long).join('\n'), qty: 2, unit: 'hour', parts, notes: [note] }));
  const b = await quotePdf({ ...quote, title: 'W'.repeat(120), message: 'Hola 💍\n'.repeat(250), lines: [...lines, line({ kind: 'discount', nameEs: long })] }, { url: '', contact });
  assert.ok(pages(b) > 5 && pages(b) < 60, String(pages(b)));
  assert.ok(pages(await quotePdf({ ...quote, title: '', client: null, eventDate: null, place: '', validUntil: null, depositPercent: 0, lang: 'en', lines: [] }, { url: '', contact: { phone: '', instagram: '' } })) === 1);
});

test('its file name is plain', () => {
  assert.equal(quotePdfName({ number: 'Q-2026-001', lang: 'es' }), 'Cotizacion-Q-2026-001.pdf');
  assert.equal(quotePdfName({ number: 'Q/"1', lang: 'en' }), 'Quote-Q1.pdf');
});
