import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COSTS,
  addDays,
  formatHours,
  formatUsd,
  isExpired,
  lineTotal,
  mergeParts,
  normalizeCosts,
  parseUsd,
  quoteNumber,
  quoteTotals,
  roundHalf,
  scaleParts,
  sendText,
  shares,
  suggestedCents,
  sumHours,
  whatsappLink,
  workParts,
  workSteps,
  EMPTY_WORK,
} from '../src/lib/pricing.ts';
import { ADDON_GROUPS, GROUP_IDS, PORTRAIT_SERVICES, SEED_NOTES, SEED_SERVICES } from '../src/lib/catalog-seed.ts';

const C = DEFAULT_COSTS;
const hoursOf = (id: string) => sumHours(workParts(SEED_SERVICES.find((s) => s.id === id)!.work, C));

test('defaults match what Michael decided', () => {
  assert.equal(C.hourCents, 2000);
  assert.equal(C.editSeconds, 30);
  assert.equal(C.photosPerHour, 100);
  assert.equal(C.depositPercent, 25);
  assert.equal(C.validityDays, 15);
  assert.equal(C.launchLabel, false);
});

test('hours follow F + C + 0.5 C + editing at 30 s per photo (about F + 2.3 C)', () => {
  // Wedding Clásica: 3 fixed + 5 coverage + 2.5 choosing + 500 photos × 30 s
  const parts = workParts({ ...EMPTY_WORK, fixedHours: 3, coverageHours: 5 }, C);
  assert.deepEqual(
    parts.map((p) => p.key),
    ['coverage', 'prep', 'select', 'edit'],
  );
  assert.equal(parts.find((p) => p.key === 'edit')!.count, 500);
  assert.ok(Math.abs(sumHours(parts) - (3 + 5 * (1 + 0.5 + 50 / 60))) < 1e-9);
  assert.equal(roundHalf(sumHours(parts)), 14.5);
});

test('catalog hours land on the agreed figures (to the half hour)', () => {
  const want: Record<string, number> = {
    'boda-esencial': 10,
    'boda-clasica': 14.5,
    'xv-sesion': 7,
    'xv-fiesta': 12.5,
    'evento-2h': 6.5,
    'evento-3h': 9,
    'evento-4h': 11.5,
    'extra-hora': 2.5,
    'extra-sesion-previa': 6,
    'contenido-plus': 13,
  };
  for (const [id, h] of Object.entries(want)) assert.equal(roundHalf(hoursOf(id)), h, id);
});

test('suggested price is hours × $20, rounded to $5', () => {
  assert.equal(suggestedCents(10, C), 20000);
  assert.equal(suggestedCents(14.67, C), 29500);
  assert.equal(suggestedCents(6.67, C), 13500);
});

test('edited photos can be typed by hand instead of the hourly average', () => {
  const parts = workParts({ ...EMPTY_WORK, coverageHours: 2, editedPhotos: 50 }, C);
  assert.equal(parts.find((p) => p.key === 'edit')!.count, 50);
  const none = workParts({ ...EMPTY_WORK, coverageHours: 2, editedPhotos: 0 }, C);
  assert.equal(none.find((p) => p.key === 'edit'), undefined);
});

test('scaling and merging parts', () => {
  const extra = workParts({ ...EMPTY_WORK, coverageHours: 1 }, C);
  const two = scaleParts(extra, 2);
  assert.equal(sumHours(two), 2 * sumHours(extra));
  assert.equal(two.find((p) => p.key === 'edit')!.count, 200);
  const merged = mergeParts([workParts({ ...EMPTY_WORK, fixedHours: 3, coverageHours: 5 }, C), two]);
  assert.equal(merged.find((p) => p.key === 'coverage')!.hours, 7);
  assert.equal(merged.find((p) => p.key === 'edit')!.count, 700);
  assert.equal(merged[0].key, 'coverage');
  const s = shares(merged);
  assert.ok(Math.abs(s.reduce((a, b) => a + b.share, 0) - 1) < 1e-9);
});

test('totals: discounts are their own lines, deposit is 25% in whole dollars', () => {
  const t = quoteTotals(
    [
      { kind: 'item', qty: 1, unitCents: 29500 },
      { kind: 'item', qty: 20, unitCents: 50 },
      { kind: 'discount', qty: 1, unitCents: 2500 },
    ],
    25,
  );
  assert.deepEqual(t, { subtotal: 30500, discount: 2500, total: 28000, deposit: 7000, balance: 21000 });
  assert.equal(lineTotal({ kind: 'discount', qty: 1, unitCents: 1000 }), -1000);
  // Never below zero
  assert.equal(quoteTotals([{ kind: 'discount', qty: 1, unitCents: 500 }], 25).total, 0);
  // Odd totals round the deposit to a whole dollar
  assert.equal(quoteTotals([{ kind: 'item', qty: 1, unitCents: 13500 }], 25).deposit, 3400);
});

test('money formatting and parsing', () => {
  assert.equal(formatUsd(29500), '$295');
  assert.equal(formatUsd(50), '$0.50');
  assert.equal(formatUsd(123450), '$1,234.50');
  assert.equal(parseUsd('295'), 29500);
  assert.equal(parseUsd('$0.50'), 50);
  assert.equal(parseUsd('29,50'), 2950);
  assert.equal(parseUsd('1,234.5'), 123450);
  assert.equal(parseUsd('abc'), null);
  assert.equal(parseUsd(''), null);
  assert.equal(formatHours(14.67, 'en'), '14.5');
  assert.equal(formatHours(24, 'es'), '24');
});

test('cost settings are clamped and filled', () => {
  const c = normalizeCosts({ hourCents: -5, depositPercent: 250, validityDays: 0, editSeconds: Number.NaN });
  assert.equal(c.hourCents, 0);
  assert.equal(c.depositPercent, 100);
  assert.equal(c.validityDays, 1);
  assert.equal(c.editSeconds, 30);
});

test('dates, numbers and expiry', () => {
  assert.equal(addDays('2026-12-25', 15), '2027-01-09');
  assert.equal(quoteNumber(2026, 7), 'Q-2026-007');
  assert.equal(isExpired('2026-12-01', '2026-12-01'), false);
  assert.equal(isExpired('2026-12-01', '2026-12-02'), true);
  assert.equal(isExpired(null, '2026-12-02'), false);
});

test('send links: WhatsApp gets the country code, email is encoded', () => {
  const msg = sendText({ lang: 'es', clientName: 'Ana Martínez', number: 'Q-2026-001', title: 'Boda de Ana y Luis', totalCents: 29500, validUntil: '2026-12-16', depositPercent: 25, url: 'https://x.test/quote/abc' });
  assert.match(msg.body, /^¡Hola Ana!/);
  assert.match(msg.body, /\$295 \(USD, sin IVA\)/);
  assert.match(msg.body, /anticipo del 25%/);
  assert.match(msg.body, /https:\/\/x\.test\/quote\/abc/);
  assert.ok(whatsappLink('7000-0000', 'hola').startsWith('https://wa.me/50370000000?text=hola'));
  assert.ok(whatsappLink('+503 6828 5524', 'x').startsWith('https://wa.me/50368285524?'));
  const en = sendText({ lang: 'en', clientName: '', number: 'Q-2026-002', title: '', totalCents: 5000, validUntil: null, depositPercent: 25, url: 'u' });
  assert.match(en.body, /^Hi! Here is your quote: \$50/);
});

test('seed catalog is consistent', () => {
  const ids = SEED_SERVICES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const notes = new Set(SEED_NOTES.map((n) => n.id));
  for (const s of SEED_SERVICES) {
    assert.ok(GROUP_IDS.has(s.group), s.id);
    for (const n of s.noteIds) assert.ok(notes.has(n), `${s.id} → ${n}`);
  }
  // The backup line is still open with Michael: not attached anywhere
  assert.ok(!SEED_SERVICES.some((s) => s.noteIds.includes('respaldo')));
  // Add-ons, prints and social media content: no set price, typed on each quote, never on the site
  for (const s of [...SEED_SERVICES, ...PORTRAIT_SERVICES].filter((x) => ADDON_GROUPS.includes(x.group))) {
    assert.equal(s.priceMode, 'from', s.id);
    assert.equal(s.priceCents, 0, s.id);
    assert.equal(s.isPublic, false, s.id);
  }
  assert.ok(SEED_SERVICES.some((s) => s.id === 'fotolibro'));
  assert.ok(PORTRAIT_SERVICES.some((s) => s.id === 'extra-lugar'));
  // Still open: hidden until priced
  for (const id of ['film-making', 'street']) assert.equal(SEED_SERVICES.find((s) => s.id === id)!.active, false);
});

test('the steps shown for a price are the sum it is made with', () => {
  for (const s of SEED_SERVICES) {
    const steps = workSteps(s.work, C);
    assert.deepEqual(steps.map(({ key, hours }) => [key, hours]), workParts(s.work, C).map(({ key, hours }) => [key, hours]));
    for (const p of steps.filter((x) => x.key === 'edit' || x.key === 'retouch')) {
      const [, photos, seconds] = p.how.match(/([\d,]+) photos? × ([\d.]+) s$/)!;
      assert.ok(Math.abs((Number(photos.replace(',', '')) * Number(seconds)) / 3600 - p.hours) < 1e-9, `${s.id}: ${p.how}`);
    }
  }
  const how = (work: Partial<typeof EMPTY_WORK>) => Object.fromEntries(workSteps({ ...EMPTY_WORK, ...work }, C).map((p) => [p.key, p.how]));
  assert.deepEqual(how({ coverageHours: 5, fixedHours: 3, retouchedPhotos: 1 }), {
    coverage: 'Set in the service',
    prep: 'Set in the service',
    select: '5 h on camera × 0.5',
    edit: '5 h × 100 photos = 500 photos × 30 s',
    retouch: '1 photo × 60 s',
  });
  assert.equal(how({ sessionHours: 1, editedPhotos: 100 }).edit, '100 photos × 30 s');
});
