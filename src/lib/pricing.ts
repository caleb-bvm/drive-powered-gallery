/*
 * Pricing math shared by the Studio, the client's quote page and the tests.
 * Pure functions only (no database, no server-only imports).
 *
 * Every price is built from visible parts: hours of coverage, choosing the
 * best shots, editing, retouching and the fixed work around a job. The client
 * sees the hours and their shares; the value of Michael's hour, the suggested
 * price and the margin stay in the Studio.
 */

export type Lang = 'es' | 'en';

/** Michael's private inputs (cost_settings, single row). */
export interface CostSettings {
  /** Value of one hour of work, in cents. Never shown to clients. */
  hourCents: number;
  /** Editing time per delivered photo, in seconds (preset adjusted per scene). */
  editSeconds: number;
  /** Retouching time per portrait, in seconds. */
  retouchSeconds: number;
  /** Hours spent choosing the best shots per hour on camera. */
  selectRatio: number;
  /** Average delivered photos per hour of coverage. An average, never a promise. */
  photosPerHour: number;
  /** Share of the total that holds the date. */
  depositPercent: number;
  /** Days a quote stays valid. */
  validityDays: number;
  /** Show "precio de lanzamiento" next to public prices (still to be decided by Michael). */
  launchLabel: boolean;
}

export const DEFAULT_COSTS: CostSettings = {
  hourCents: 2000,
  editSeconds: 30,
  retouchSeconds: 60,
  selectRatio: 0.5,
  photosPerHour: 100,
  depositPercent: 25,
  validityDays: 15,
  launchLabel: false,
};

/** Merge stored settings over the defaults and keep every number in a sane range. */
export function normalizeCosts(raw: Partial<CostSettings> | null | undefined): CostSettings {
  const r = { ...DEFAULT_COSTS, ...(raw ?? {}) };
  const num = (v: unknown, d: number, min: number, max: number) => {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
  };
  return {
    hourCents: Math.round(num(r.hourCents, DEFAULT_COSTS.hourCents, 0, 1_000_000)),
    editSeconds: num(r.editSeconds, DEFAULT_COSTS.editSeconds, 0, 3600),
    retouchSeconds: num(r.retouchSeconds, DEFAULT_COSTS.retouchSeconds, 0, 7200),
    selectRatio: num(r.selectRatio, DEFAULT_COSTS.selectRatio, 0, 10),
    photosPerHour: Math.round(num(r.photosPerHour, DEFAULT_COSTS.photosPerHour, 0, 2000)),
    depositPercent: Math.round(num(r.depositPercent, DEFAULT_COSTS.depositPercent, 0, 100)),
    validityDays: Math.round(num(r.validityDays, DEFAULT_COSTS.validityDays, 1, 365)),
    launchLabel: Boolean(r.launchLabel),
  };
}

/** The work a service takes, as structured fields. */
export interface WorkSpec {
  /** Planning, setup, backup, gallery and delivery. */
  fixedHours: number;
  /** Hours on camera at the event. */
  coverageHours: number;
  /** Hours of a portrait session (pre-wedding, XV session, content). */
  sessionHours: number;
  /** Delivered photos from coverage. Null = photosPerHour × coverage hours. */
  editedPhotos: number | null;
  /** Retouched portraits (about a minute each). */
  retouchedPhotos: number;
  /** Any other hours, typed by hand. */
  extraHours: number;
}

export const EMPTY_WORK: WorkSpec = { fixedHours: 0, coverageHours: 0, sessionHours: 0, editedPhotos: null, retouchedPhotos: 0, extraHours: 0 };

export type PartKey = 'prep' | 'coverage' | 'session' | 'select' | 'edit' | 'retouch' | 'extra';

export interface HoursPart {
  key: PartKey;
  hours: number;
  /** Photos behind the part (edit, retouch). */
  count?: number;
}

export const PART_ORDER: PartKey[] = ['coverage', 'session', 'prep', 'select', 'edit', 'retouch', 'extra'];

/** Parts the client actually sees Michael working (on camera). */
export const ON_CAMERA: ReadonlySet<PartKey> = new Set(['coverage', 'session']);

const pos = (n: number | null | undefined) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** Turn a service into hours of work, one part per kind of work. Zero parts are left out. */
export function workParts(w: WorkSpec, c: CostSettings): HoursPart[] {
  const coverage = pos(w.coverageHours);
  const session = pos(w.sessionHours);
  const edited = w.editedPhotos === null || w.editedPhotos === undefined ? Math.round(c.photosPerHour * coverage) : Math.round(pos(w.editedPhotos));
  const retouched = Math.round(pos(w.retouchedPhotos));
  const parts: HoursPart[] = [
    { key: 'coverage', hours: coverage },
    { key: 'session', hours: session },
    { key: 'prep', hours: pos(w.fixedHours) },
    { key: 'select', hours: c.selectRatio * (coverage + session) },
    { key: 'edit', hours: (edited * c.editSeconds) / 3600, count: edited },
    { key: 'retouch', hours: (retouched * c.retouchSeconds) / 3600, count: retouched },
    { key: 'extra', hours: pos(w.extraHours) },
  ];
  return parts.filter((p) => p.hours > 0);
}

/** Up to two decimals, for showing how a sum is made. Clients see half hours (formatHours). */
export const exact = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);

/**
 * The same parts, each with how its hours come out, for the Studio. The hours are
 * the ones of workParts: only the words are made here.
 */
export function workSteps(w: WorkSpec, c: CostSettings): (HoursPart & { how: string })[] {
  const onCamera = pos(w.coverageHours) + pos(w.sessionHours);
  const photos = (n = 0) => `${exact(n)} ${n === 1 ? 'photo' : 'photos'}`;
  const how = (p: HoursPart) => {
    if (p.key === 'select') return `${exact(onCamera)} h on camera × ${exact(c.selectRatio)}`;
    if (p.key === 'retouch') return `${photos(p.count)} × ${exact(c.retouchSeconds)} s`;
    if (p.key !== 'edit') return 'Set in the service';
    const each = `${photos(p.count)} × ${exact(c.editSeconds)} s`;
    return w.editedPhotos === null || w.editedPhotos === undefined ? `${exact(pos(w.coverageHours))} h × ${photos(c.photosPerHour)} = ${each}` : each;
  };
  return workParts(w, c).map((p) => ({ ...p, how: how(p) }));
}

export const sumHours = (parts: HoursPart[]) => parts.reduce((s, p) => s + p.hours, 0);

/** Multiply every part by a quantity (two extra hours, three sessions...). */
export function scaleParts(parts: HoursPart[], qty: number): HoursPart[] {
  const q = pos(qty);
  return parts.map((p) => ({ ...p, hours: p.hours * q, ...(p.count !== undefined ? { count: Math.round(p.count * q) } : {}) }));
}

/** Add parts of several lines together, keeping one entry per kind of work. */
export function mergeParts(list: HoursPart[][]): HoursPart[] {
  const by = new Map<PartKey, HoursPart>();
  for (const parts of list)
    for (const p of parts) {
      const cur = by.get(p.key);
      if (!cur) by.set(p.key, { ...p });
      else {
        cur.hours += p.hours;
        if (p.count !== undefined) cur.count = (cur.count ?? 0) + p.count;
      }
    }
  return PART_ORDER.filter((k) => by.has(k)).map((k) => by.get(k)!);
}

/** Hours rounded to the nearest half hour, the way they are shown. */
export const roundHalf = (h: number) => Math.round(h * 2) / 2;

/** Hours × value of the hour, rounded to $5. Private. */
export function suggestedCents(hours: number, c: CostSettings): number {
  return Math.round((hours * c.hourCents) / 500) * 500;
}

/* ---- quote totals ------------------------------------------------------- */

export type LineKind = 'item' | 'discount';

export interface LineMoney {
  kind: LineKind;
  qty: number;
  unitCents: number;
}

export function lineTotal(l: LineMoney): number {
  const t = Math.round(pos(l.qty) * Math.max(0, Math.round(l.unitCents)));
  return l.kind === 'discount' ? -t : t;
}

export interface Totals {
  subtotal: number;
  discount: number;
  total: number;
  deposit: number;
  balance: number;
}

/** Totals in cents. The deposit is rounded to whole dollars. */
export function quoteTotals(lines: LineMoney[], depositPercent: number): Totals {
  let subtotal = 0;
  let discount = 0;
  for (const l of lines) {
    const t = lineTotal(l);
    if (t < 0) discount -= t;
    else subtotal += t;
  }
  const total = Math.max(0, subtotal - discount);
  const deposit = Math.min(total, Math.round((total * Math.min(100, Math.max(0, depositPercent))) / 100 / 100) * 100);
  return { subtotal, discount, total, deposit, balance: total - deposit };
}

/** Each kind of work as a share of all hours (0 to 1), for the "where your money goes" bar. */
export function shares(parts: HoursPart[]): { key: PartKey; share: number }[] {
  const total = sumHours(parts);
  if (total <= 0) return [];
  return parts.map((p) => ({ key: p.key, share: p.hours / total }));
}

/* ---- formatting --------------------------------------------------------- */

/** "$295", "$0.50", "$1,234.50". USD, without IVA. */
export function formatUsd(cents: number): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** "29.50" / "$29,50" / "30" → cents. Null when it isn't a number. */
export function parseUsd(input: string): number | null {
  const s = input.replace(/[$\s]/g, '').replace(/,(\d{1,2})$/, '.$1').replace(/,/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export function formatHours(h: number, lang: Lang): string {
  const r = roundHalf(h);
  return new Intl.NumberFormat(lang === 'es' ? 'es-SV' : 'en-US', { maximumFractionDigits: 1 }).format(r);
}

export const PART_LABELS: Record<PartKey, Record<Lang, (n?: number) => string>> = {
  coverage: { es: () => 'Cobertura el día del evento', en: () => 'Coverage on the day' },
  session: { es: () => 'Sesión de fotos', en: () => 'Photo session' },
  prep: { es: () => 'Planificación, preparación, respaldo y entrega', en: () => 'Planning, setup, backup and delivery' },
  select: { es: () => 'Escoger las mejores fotos', en: () => 'Choosing the best shots' },
  edit: { es: (n) => `Editar unas ${n ?? 0} fotos, escena por escena`, en: (n) => `Editing about ${n ?? 0} photos, scene by scene` },
  retouch: { es: (n) => `Retocar ${n ?? 0} retratos`, en: (n) => `Retouching ${n ?? 0} portraits` },
  extra: { es: () => 'Trabajo adicional', en: () => 'Additional work' },
};

export const partLabel = (p: HoursPart, lang: Lang) => PART_LABELS[p.key][lang](p.count);

/* ---- dates and numbers -------------------------------------------------- */

/** Today in El Salvador as YYYY-MM-DD. */
export function todaySV(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(ymd: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-SV' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${ymd}T12:00:00Z`),
  );
}

/** Q-2026-007 */
export const quoteNumber = (year: number, n: number) => `Q-${year}-${String(n).padStart(3, '0')}`;

/** A quote is expired once its last valid day has passed (El Salvador time). */
export const isExpired = (validUntil: string | null, today = todaySV()) => Boolean(validUntil && validUntil < today);

/* ---- sending ------------------------------------------------------------ */

export interface SendInfo {
  lang: Lang;
  clientName: string;
  number: string;
  title: string;
  totalCents: number;
  validUntil: string | null;
  depositPercent: number;
  url: string;
}

const firstName = (s: string) => s.trim().split(/\s+/)[0] ?? '';

export function sendText(q: SendInfo): { subject: string; body: string } {
  const name = firstName(q.clientName);
  const total = formatUsd(q.totalCents);
  const until = q.validUntil ? formatDate(q.validUntil, q.lang) : '';
  if (q.lang === 'en') {
    return {
      subject: `Your quote ${q.number}${q.title ? ` · ${q.title}` : ''} · Caleb's Gallery`,
      body: [
        `Hi${name ? ` ${name}` : ''}! Here is your quote${q.title ? ` for ${q.title}` : ''}: ${total} (USD, before IVA).`,
        `It lists everything included and the hours of work behind each part.`,
        until ? `Valid until ${until}. A ${q.depositPercent}% deposit holds your date.` : `A ${q.depositPercent}% deposit holds your date.`,
        ``,
        q.url,
        ``,
        `Caleb`,
      ].join('\n'),
    };
  }
  return {
    subject: `Tu cotización ${q.number}${q.title ? ` · ${q.title}` : ''} · Caleb's Gallery`,
    body: [
      `¡Hola${name ? ` ${name}` : ''}! Aquí está tu cotización${q.title ? ` para ${q.title}` : ''}: ${total} (USD, sin IVA).`,
      `Incluye todo lo que recibes y las horas de trabajo detrás de cada parte.`,
      until ? `Válida hasta el ${until}. Con un anticipo del ${q.depositPercent}% apartas tu fecha.` : `Con un anticipo del ${q.depositPercent}% apartas tu fecha.`,
      ``,
      q.url,
      ``,
      `Caleb`,
    ].join('\n'),
  };
}

/** wa.me link with the message ready to send. Without a number, WhatsApp asks whom to send it to. */
export function whatsappLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  // Eight-digit Salvadoran numbers get the country code
  const full = digits.length === 8 ? `503${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
