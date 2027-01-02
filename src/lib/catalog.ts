import 'server-only';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { slugify } from '@/lib/categories';
import { ADDON_GROUPS, GROUP_IDS, PORTRAIT_SERVICES, SEED_NOTES, SEED_SERVICES, type PriceMode, type PriceUnit, type ServiceKind } from '@/lib/catalog-seed';
import { normalizeCosts, type CostSettings } from '@/lib/pricing';
import type { Service, ValueNote } from '@/lib/sales-types';
import { freeSanSalvador, normalizeTravel, raiseFares, type TravelSettings } from '@/lib/travel';

export type { Service, ValueNote };

/*
 * Services catalog, "why" notes and the private cost basis.
 * The first read writes the catalog agreed with Michael (catalog-seed.ts).
 */

export class CatalogError extends Error {}

type ServiceRow = typeof schema.services.$inferSelect;

const toService = (r: ServiceRow): Service => ({
  id: r.id,
  group: r.group,
  kind: r.kind as ServiceKind,
  nameEs: r.nameEs,
  nameEn: r.nameEn,
  descEs: r.descEs,
  descEn: r.descEn,
  includesEs: r.includesEs,
  includesEn: r.includesEn,
  priceCents: r.priceCents,
  priceMode: r.priceMode as PriceMode,
  unit: r.unit as PriceUnit,
  work: {
    fixedHours: r.fixedHours,
    coverageHours: r.coverageHours,
    sessionHours: r.sessionHours,
    editedPhotos: r.editedPhotos,
    retouchedPhotos: r.retouchedPhotos,
    extraHours: r.extraHours,
  },
  noteIds: Array.isArray(r.noteIds) ? r.noteIds : [],
  popular: r.popular,
  isPublic: r.isPublic,
  active: r.active,
  sort: r.sort,
});

const g = globalThis as unknown as { __mgCatalog?: Promise<void> };

/**
 * Catalogs seeded before the portrait packages existed get them once: only
 * while the portraits group is empty, so a catalog that already has its own
 * portrait services is left alone.
 */
async function addPortraits() {
  const db = await getDb();
  const rows = await db.select({ id: schema.services.id, group: schema.services.group, sort: schema.services.sort }).from(schema.services);
  if (rows.some((r) => r.group === 'retratos')) return;
  const start = rows.reduce((m, r) => Math.max(m, r.sort), -1) + 1;
  await db
    .insert(schema.services)
    .values(PORTRAIT_SERVICES.map(({ work, ...s }, i) => ({ ...s, ...work, sort: start + i })))
    .onConflictDoNothing();
}

/** Bump when a one-time step is added to catalogSteps. */
const CATALOG_VERSION = 5;

/**
 * One-time changes to a catalog that was seeded before them, each run once and
 * recorded in cost_settings.catalog_version so later edits in the Studio stick.
 * 1: add-ons, prints and social media content come back (an earlier version
 *    deleted them) with no set price, typed on each quote, and off the site.
 * 2: superseded by 5.
 * 3: travel starts at $20, $40 and $60 instead of $10, $20 and $40. Fares
 *    changed in the Studio are left alone.
 * 4: travel to San Salvador is free for every service.
 * 5: only La Paz and San Salvador travel free, and the note says so. A note
 *    already reworded in the Studio is left alone.
 */
async function catalogSteps(version: number) {
  if (version >= CATALOG_VERSION) return;
  const db = await getDb();
  if (version < 1) {
    const rows = await db.select({ id: schema.services.id, sort: schema.services.sort }).from(schema.services);
    const have = new Set(rows.map((r) => r.id));
    const start = rows.reduce((m, r) => Math.max(m, r.sort), -1) + 1;
    const missing = [...SEED_SERVICES, ...PORTRAIT_SERVICES].filter((s) => ADDON_GROUPS.includes(s.group) && !have.has(s.id));
    if (missing.length)
      await db
        .insert(schema.services)
        .values(missing.map(({ work, ...s }, i) => ({ ...s, ...work, sort: start + i })))
        .onConflictDoNothing();
    await db
      .update(schema.services)
      .set({ priceMode: 'from', priceCents: 0, isPublic: false, updatedAt: new Date() })
      .where(inArray(schema.services.group, ADDON_GROUPS));
  }
  if (version < 5) {
    const now = SEED_NOTES.find((n) => n.id === 'traslado')!;
    const n = schema.valueNotes;
    await db
      .update(n)
      .set({ titleEs: now.titleEs, textEs: now.textEs })
      .where(and(eq(n.id, now.id), eq(n.titleEs, 'Sin costo de traslado.'), inArray(n.textEs, ['El precio es el mismo en cualquier parte del país.', 'El precio es el mismo en toda la Zona Central y Paracentral.'])));
    await db
      .update(n)
      .set({ titleEn: now.titleEn, textEn: now.textEn })
      .where(and(eq(n.id, now.id), eq(n.titleEn, 'No travel charge.'), inArray(n.textEn, ['The price is the same anywhere in the country.', 'The price is the same across the Central and Paracentral zones.'])));
  }
  if (version < 4) {
    const [row] = await db.select({ travel: schema.costSettings.travel }).from(schema.costSettings).where(eq(schema.costSettings.id, 1));
    if (row?.travel) await db.update(schema.costSettings).set({ travel: freeSanSalvador(version < 3 ? raiseFares(row.travel) : row.travel) }).where(eq(schema.costSettings.id, 1));
  }
  await db.update(schema.costSettings).set({ catalogVersion: CATALOG_VERSION }).where(eq(schema.costSettings.id, 1));
}

/** Write the cost basis and the agreed catalog once. */
export function ensureCatalog(): Promise<void> {
  if (!g.__mgCatalog) {
    g.__mgCatalog = (async () => {
      const db = await getDb();
      const [row] = await db.select().from(schema.costSettings).where(eq(schema.costSettings.id, 1));
      if (row?.seededAt) {
        await addPortraits();
        return catalogSteps(row.catalogVersion);
      }
      await db.transaction(async (tx) => {
        await tx
          .insert(schema.costSettings)
          .values({ id: 1, data: normalizeCosts(null), seededAt: new Date(), catalogVersion: CATALOG_VERSION })
          .onConflictDoUpdate({ target: schema.costSettings.id, set: { seededAt: new Date(), catalogVersion: CATALOG_VERSION } });
        await tx
          .insert(schema.valueNotes)
          .values(SEED_NOTES.map((n, i) => ({ ...n, sort: i })))
          .onConflictDoNothing();
        await tx
          .insert(schema.services)
          .values(SEED_SERVICES.map(({ work, ...s }, i) => ({ ...s, ...work, sort: i })))
          .onConflictDoNothing();
      });
    })().catch((e) => {
      g.__mgCatalog = undefined;
      throw e;
    });
  }
  return g.__mgCatalog;
}

/* ---- cost basis --------------------------------------------------------- */

export async function getCosts(): Promise<CostSettings> {
  await ensureCatalog();
  const db = await getDb();
  const [row] = await db.select().from(schema.costSettings).where(eq(schema.costSettings.id, 1));
  return normalizeCosts(row?.data as Partial<CostSettings> | undefined);
}

/** Saves the numbers and, with them, the prices taken from what they suggest (by service, in cents): all of it or nothing. */
export async function saveCosts(input: Partial<CostSettings>, prices: Record<string, number> = {}): Promise<CostSettings> {
  await ensureCatalog();
  const data = normalizeCosts(input);
  const db = await getDb();
  const updatedAt = new Date();
  await db.transaction(async (tx) => {
    for (const [id, cents] of Object.entries(prices)) {
      if (!Number.isFinite(cents) || cents <= 0) throw new CatalogError('One of the prices isn’t a number.');
      const res = await tx
        .update(schema.services)
        .set({ priceCents: Math.round(num(cents, 10_000_000)), updatedAt })
        .where(eq(schema.services.id, id))
        .returning({ id: schema.services.id });
      if (!res.length) throw new CatalogError('One of those services no longer exists. Reload the page.');
    }
    await tx.update(schema.costSettings).set({ data, updatedAt }).where(eq(schema.costSettings.id, 1));
  });
  return data;
}

/* ---- travel fares ------------------------------------------------------- */

export async function getTravel(): Promise<TravelSettings> {
  await ensureCatalog();
  const db = await getDb();
  const [row] = await db.select({ travel: schema.costSettings.travel }).from(schema.costSettings).where(eq(schema.costSettings.id, 1));
  return normalizeTravel(row?.travel);
}

export async function saveTravel(input: TravelSettings): Promise<TravelSettings> {
  await ensureCatalog();
  const travel = normalizeTravel(input);
  const db = await getDb();
  await db.update(schema.costSettings).set({ travel, updatedAt: new Date() }).where(eq(schema.costSettings.id, 1));
  return travel;
}

/* ---- services ----------------------------------------------------------- */

export async function listServices(opts: { publicOnly?: boolean } = {}): Promise<Service[]> {
  await ensureCatalog();
  const db = await getDb();
  const rows = await db.select().from(schema.services).orderBy(asc(schema.services.sort), asc(schema.services.createdAt));
  const all = rows.map(toService);
  return opts.publicOnly ? all.filter((s) => s.active && s.isPublic) : all;
}

export async function getService(id: string): Promise<Service | null> {
  await ensureCatalog();
  const db = await getDb();
  const [row] = await db.select().from(schema.services).where(eq(schema.services.id, id));
  return row ? toService(row) : null;
}

const clean = (s: unknown, max: number) => String(s ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
const line = (s: unknown, max: number) => clean(s, max).replace(/\s+/g, ' ');
const num = (v: unknown, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};

const KINDS: ServiceKind[] = ['package', 'addon', 'print', 'other'];
const MODES: PriceMode[] = ['fixed', 'from'];
const UNITS: PriceUnit[] = ['flat', 'month', 'each', 'hour'];

export type ServiceInput = Omit<Service, 'id' | 'sort'> & { id?: string };

export async function saveService(input: ServiceInput): Promise<Service> {
  const nameEs = line(input.nameEs, 60);
  if (!nameEs) throw new CatalogError('Write the Spanish name.');
  if (!GROUP_IDS.has(input.group)) throw new CatalogError('Pick a group.');
  const w = input.work;
  const values = {
    group: input.group,
    kind: KINDS.includes(input.kind) ? input.kind : 'package',
    nameEs,
    nameEn: line(input.nameEn, 60),
    descEs: clean(input.descEs, 400),
    descEn: clean(input.descEn, 400),
    includesEs: clean(input.includesEs, 1200),
    includesEn: clean(input.includesEn, 1200),
    priceCents: Math.round(num(input.priceCents, 10_000_000)),
    priceMode: MODES.includes(input.priceMode) ? input.priceMode : 'fixed',
    unit: UNITS.includes(input.unit) ? input.unit : 'flat',
    fixedHours: num(w.fixedHours, 500),
    coverageHours: num(w.coverageHours, 500),
    sessionHours: num(w.sessionHours, 500),
    editedPhotos: w.editedPhotos === null || w.editedPhotos === undefined || (w.editedPhotos as unknown) === '' ? null : Math.round(num(w.editedPhotos, 100_000)),
    retouchedPhotos: Math.round(num(w.retouchedPhotos, 100_000)),
    extraHours: num(w.extraHours, 500),
    noteIds: (input.noteIds ?? []).filter((x) => typeof x === 'string').slice(0, 30),
    popular: Boolean(input.popular),
    isPublic: Boolean(input.isPublic),
    active: Boolean(input.active),
    updatedAt: new Date(),
  };
  const db = await getDb();
  if (input.id) {
    const res = await db.update(schema.services).set(values).where(eq(schema.services.id, input.id)).returning();
    if (!res.length) throw new CatalogError('That service no longer exists.');
    return toService(res[0]);
  }
  const taken = new Set((await listServices()).map((s) => s.id));
  const base = slugify(`${input.group} ${nameEs}`) || 'servicio';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const sort = taken.size;
  const [row] = await db
    .insert(schema.services)
    .values({ id, sort, ...values })
    .returning();
  return toService(row);
}

export async function deleteService(id: string) {
  const db = await getDb();
  await db.delete(schema.services).where(eq(schema.services.id, id));
}

/** Move a service one place up or down inside its group. */
export async function moveService(id: string, dir: -1 | 1) {
  const all = await listServices();
  const me = all.find((s) => s.id === id);
  if (!me) return;
  const group = all.filter((s) => s.group === me.group);
  const i = group.indexOf(me);
  const other = group[i + dir];
  if (!other) return;
  const db = await getDb();
  // Renumber everything so equal sort values never get stuck
  const order = all.map((s) => s.id);
  const a = order.indexOf(me.id);
  const b = order.indexOf(other.id);
  [order[a], order[b]] = [order[b], order[a]];
  await db.transaction(async (tx) => {
    for (let k = 0; k < order.length; k++) await tx.update(schema.services).set({ sort: k }).where(eq(schema.services.id, order[k]));
  });
}

/* ---- "why" notes -------------------------------------------------------- */

export async function listNotes(): Promise<ValueNote[]> {
  await ensureCatalog();
  const db = await getDb();
  const rows = await db.select().from(schema.valueNotes).orderBy(asc(schema.valueNotes.sort), asc(schema.valueNotes.createdAt));
  return rows.map(({ createdAt: _, ...r }) => r);
}

export async function saveNote(input: { id?: string; titleEs: string; titleEn: string; textEs: string; textEn: string }): Promise<ValueNote> {
  const titleEs = line(input.titleEs, 80);
  if (!titleEs) throw new CatalogError('Write the Spanish title.');
  const values = { titleEs, titleEn: line(input.titleEn, 80), textEs: clean(input.textEs, 500), textEn: clean(input.textEn, 500) };
  const db = await getDb();
  if (input.id) {
    const [row] = await db.update(schema.valueNotes).set(values).where(eq(schema.valueNotes.id, input.id)).returning();
    if (!row) throw new CatalogError('That note no longer exists.');
    const { createdAt: _, ...r } = row;
    return r;
  }
  const existing = await listNotes();
  const taken = new Set(existing.map((n) => n.id));
  const base = slugify(titleEs).slice(0, 30) || 'nota';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const [row] = await db
    .insert(schema.valueNotes)
    .values({ id, sort: existing.length, ...values })
    .returning();
  const { createdAt: _, ...r } = row;
  return r;
}

export async function deleteNote(id: string) {
  const db = await getDb();
  await db.delete(schema.valueNotes).where(eq(schema.valueNotes.id, id));
  // Detach it from every service
  const all = await listServices();
  for (const s of all.filter((x) => x.noteIds.includes(id)))
    await db
      .update(schema.services)
      .set({ noteIds: s.noteIds.filter((n) => n !== id) })
      .where(eq(schema.services.id, s.id));
}
