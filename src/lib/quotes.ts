import 'server-only';
import { asc, desc, eq, like } from 'drizzle-orm';
import { getDb, schema, type DB } from '@/lib/db';
import { randomId } from '@/lib/crypto';
import { getCosts } from '@/lib/catalog';
import type { PriceUnit } from '@/lib/catalog-seed';
import { addDays, isExpired, quoteNumber, quoteTotals, todaySV, type HoursPart, type Lang, type LineKind } from '@/lib/pricing';
import type { Client, NoteSnap, Quote, QuoteLine, QuoteStatus } from '@/lib/sales-types';

export class QuoteError extends Error {}

type QuoteRow = typeof schema.quotes.$inferSelect;
type ClientRow = typeof schema.clients.$inferSelect;
type LineRow = typeof schema.quoteLines.$inferSelect;

const lang = (s: string): Lang => (s === 'en' ? 'en' : 'es');
const iso = (d: Date | null) => (d ? d.toISOString() : null);

const toClient = (r: ClientRow): Client => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, lang: lang(r.lang), notes: r.notes });

const toLine = (r: LineRow): QuoteLine => ({
  kind: (r.kind === 'discount' ? 'discount' : 'item') as LineKind,
  serviceId: r.serviceId,
  nameEs: r.nameEs,
  nameEn: r.nameEn,
  descEs: r.descEs,
  descEn: r.descEn,
  includesEs: r.includesEs,
  includesEn: r.includesEn,
  qty: r.qty,
  unitCents: r.unitCents,
  unit: r.unit as PriceUnit,
  parts: (Array.isArray(r.parts) ? r.parts : []) as HoursPart[],
  notes: (Array.isArray(r.notes) ? r.notes : []) as NoteSnap[],
});

function toQuote(q: QuoteRow, client: ClientRow | null, lines: LineRow[]): Quote {
  return {
    id: q.id,
    number: q.number,
    token: q.token,
    client: client ? toClient(client) : null,
    lang: lang(q.lang),
    status: q.status as QuoteStatus,
    version: q.version,
    title: q.title,
    eventDate: q.eventDate,
    place: q.place,
    message: q.message,
    validUntil: q.validUntil,
    depositPercent: q.depositPercent,
    totalCents: q.totalCents,
    sentAt: iso(q.sentAt),
    openedAt: iso(q.openedAt),
    openCount: q.openCount,
    acceptedAt: iso(q.acceptedAt),
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
    lines: lines.map(toLine),
  };
}

/* ---- clients ------------------------------------------------------------ */

export async function listClients(): Promise<Client[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.clients).orderBy(asc(schema.clients.name));
  return rows.map(toClient);
}

/* ---- quotes ------------------------------------------------------------- */

export interface QuoteSummary {
  id: string;
  number: string;
  clientName: string;
  title: string;
  eventDate: string | null;
  totalCents: number;
  status: QuoteStatus;
  expired: boolean;
  validUntil: string | null;
  version: number;
  sentAt: string | null;
  openedAt: string | null;
  openCount: number;
  updatedAt: string;
}

export async function listQuotes(): Promise<QuoteSummary[]> {
  const db = await getDb();
  const rows = await db
    .select({ q: schema.quotes, clientName: schema.clients.name })
    .from(schema.quotes)
    .leftJoin(schema.clients, eq(schema.quotes.clientId, schema.clients.id))
    .orderBy(desc(schema.quotes.createdAt));
  const today = todaySV();
  return rows.map(({ q, clientName }) => ({
    id: q.id,
    number: q.number,
    clientName: clientName ?? '',
    title: q.title,
    eventDate: q.eventDate,
    totalCents: q.totalCents,
    status: q.status as QuoteStatus,
    expired: q.status !== 'accepted' && isExpired(q.validUntil, today),
    validUntil: q.validUntil,
    version: q.version,
    sentAt: iso(q.sentAt),
    openedAt: iso(q.openedAt),
    openCount: q.openCount,
    updatedAt: q.updatedAt.toISOString(),
  }));
}

async function load(where: ReturnType<typeof eq>): Promise<Quote | null> {
  const db = await getDb();
  const [row] = await db
    .select({ q: schema.quotes, c: schema.clients })
    .from(schema.quotes)
    .leftJoin(schema.clients, eq(schema.quotes.clientId, schema.clients.id))
    .where(where);
  if (!row) return null;
  const lines = await db.select().from(schema.quoteLines).where(eq(schema.quoteLines.quoteId, row.q.id)).orderBy(asc(schema.quoteLines.sort));
  return toQuote(row.q, row.c, lines);
}

export const getQuote = (id: string) => load(eq(schema.quotes.id, id));

export async function quoteByToken(token: string): Promise<Quote | null> {
  if (!/^[\w-]{16,64}$/.test(token)) return null;
  return load(eq(schema.quotes.token, token));
}

export interface QuoteInput {
  id?: string;
  client: { id?: string; name: string; phone: string; email: string; lang: Lang };
  lang: Lang;
  title: string;
  eventDate: string;
  place: string;
  message: string;
  validUntil: string;
  depositPercent: number;
  lines: QuoteLine[];
}

const t = (s: unknown, max: number) => String(s ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
const ymd = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const finite = (n: unknown, min: number, max: number, d: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
};

function cleanLine(l: QuoteLine): QuoteLine {
  const kind: LineKind = l.kind === 'discount' ? 'discount' : 'item';
  return {
    kind,
    serviceId: typeof l.serviceId === 'string' ? l.serviceId.slice(0, 80) : null,
    nameEs: t(l.nameEs, 120),
    nameEn: t(l.nameEn, 120),
    descEs: t(l.descEs, 600),
    descEn: t(l.descEn, 600),
    includesEs: t(l.includesEs, 1500),
    includesEn: t(l.includesEn, 1500),
    qty: finite(l.qty, 0, 10_000, 1),
    unitCents: Math.round(finite(l.unitCents, 0, 10_000_000, 0)),
    unit: (['flat', 'month', 'each', 'hour'] as const).includes(l.unit) ? l.unit : 'flat',
    parts: (Array.isArray(l.parts) ? l.parts : [])
      .filter((p) => p && typeof p.key === 'string' && Number.isFinite(p.hours))
      .slice(0, 10)
      .map((p) => ({ key: p.key, hours: Math.max(0, p.hours), ...(Number.isFinite(p.count) ? { count: Math.round(p.count!) } : {}) })),
    notes: (Array.isArray(l.notes) ? l.notes : []).slice(0, 20).map((n) => ({
      titleEs: t(n.titleEs, 120),
      titleEn: t(n.titleEn, 120),
      textEs: t(n.textEs, 600),
      textEn: t(n.textEn, 600),
    })),
  };
}

/** Runs inside the save transaction: the embedded database has a single connection. */
async function nextNumber(tx: Pick<DB, 'select'>, year: number): Promise<string> {
  const rows = await tx
    .select({ n: schema.quotes.number })
    .from(schema.quotes)
    .where(like(schema.quotes.number, `Q-${year}-%`));
  const max = rows.reduce((m, r) => Math.max(m, parseInt(r.n.split('-')[2] ?? '0', 10) || 0), 0);
  return quoteNumber(year, max + 1);
}

/** Create or update a quote with its client and lines. Editing a quote that was sent makes a new version. */
export async function saveQuote(input: QuoteInput): Promise<{ id: string; version: number }> {
  const db = await getDb();
  const costs = await getCosts();
  const lines = (input.lines ?? []).map(cleanLine).filter((l) => l.nameEs || l.nameEn);
  if (!lines.length) throw new QuoteError('Add at least one line.');
  const clientName = t(input.client?.name, 120);
  if (!clientName) throw new QuoteError('Write the client’s name.');
  const totals = quoteTotals(lines, input.depositPercent);
  const deposit = Math.round(finite(input.depositPercent, 0, 100, costs.depositPercent));
  const now = new Date();

  return db.transaction(async (tx) => {
    // Client: update the chosen one, or add a new one
    const c = {
      name: clientName,
      phone: t(input.client.phone, 40),
      email: t(input.client.email, 160),
      lang: lang(input.client.lang),
      updatedAt: now,
    };
    let clientId = input.client.id || null;
    if (clientId) {
      const res = await tx.update(schema.clients).set(c).where(eq(schema.clients.id, clientId)).returning({ id: schema.clients.id });
      if (!res.length) clientId = null;
    }
    if (!clientId) {
      clientId = randomId(9);
      await tx.insert(schema.clients).values({ id: clientId, ...c });
    }

    const fields = {
      clientId,
      lang: lang(input.lang),
      title: t(input.title, 120),
      eventDate: ymd(input.eventDate),
      place: t(input.place, 160),
      message: t(input.message, 2000),
      validUntil: ymd(input.validUntil) ?? addDays(todaySV(), costs.validityDays),
      depositPercent: deposit,
      totalCents: totals.total,
      updatedAt: now,
    };

    let id = input.id;
    let version = 1;
    if (id) {
      const [cur] = await tx.select().from(schema.quotes).where(eq(schema.quotes.id, id));
      if (!cur) throw new QuoteError('That quote no longer exists.');
      // Once the client has it, a change is a new version. An accepted quote goes back to sent.
      version = cur.sentAt ? cur.version + 1 : cur.version;
      const status = cur.status === 'accepted' || cur.status === 'declined' ? 'sent' : cur.status;
      await tx
        .update(schema.quotes)
        .set({ ...fields, version, status, ...(status !== cur.status ? { acceptedAt: null } : {}) })
        .where(eq(schema.quotes.id, id));
      await tx.delete(schema.quoteLines).where(eq(schema.quoteLines.quoteId, id));
    } else {
      id = randomId(9);
      const number = await nextNumber(tx, Number(todaySV().slice(0, 4)));
      await tx.insert(schema.quotes).values({ id, number, token: randomId(18), ...fields });
    }
    await tx.insert(schema.quoteLines).values(lines.map((l, i) => ({ ...l, quoteId: id!, sort: i })));
    return { id: id!, version };
  });
}

export async function markSent(id: string) {
  const db = await getDb();
  const [q] = await db.select().from(schema.quotes).where(eq(schema.quotes.id, id));
  if (!q) throw new QuoteError('That quote no longer exists.');
  await db
    .update(schema.quotes)
    .set({ sentAt: new Date(), status: q.status === 'draft' ? 'sent' : q.status })
    .where(eq(schema.quotes.id, id));
}

export async function setStatus(id: string, status: QuoteStatus) {
  if (!['draft', 'sent', 'accepted', 'declined'].includes(status)) throw new QuoteError('Unknown status.');
  const db = await getDb();
  await db
    .update(schema.quotes)
    .set({ status, acceptedAt: status === 'accepted' ? new Date() : null })
    .where(eq(schema.quotes.id, id));
}

/** The client opened their link. */
export async function markOpened(id: string) {
  const db = await getDb();
  const [q] = await db.select({ openedAt: schema.quotes.openedAt, openCount: schema.quotes.openCount }).from(schema.quotes).where(eq(schema.quotes.id, id));
  if (!q) return;
  await db
    .update(schema.quotes)
    .set({ openedAt: q.openedAt ?? new Date(), openCount: q.openCount + 1 })
    .where(eq(schema.quotes.id, id));
}

/** The client pressed Accept on their link. Expired and declined quotes can't be accepted. */
export async function acceptByToken(token: string): Promise<'accepted' | 'expired' | 'missing'> {
  const q = await quoteByToken(token);
  if (!q) return 'missing';
  if (q.status === 'declined') return 'expired';
  if (q.status === 'accepted') return 'accepted';
  if (isExpired(q.validUntil)) return 'expired';
  const db = await getDb();
  await db.update(schema.quotes).set({ status: 'accepted', acceptedAt: new Date() }).where(eq(schema.quotes.id, q.id));
  return 'accepted';
}

export async function deleteQuote(id: string) {
  const db = await getDb();
  await db.delete(schema.quotes).where(eq(schema.quotes.id, id));
}
