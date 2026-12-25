/*
 * Travel fares by municipality, leaving from San Pedro Masahuat (La Paz).
 * Pure functions only (no database, no server-only imports): shared by the
 * Studio, the public site and the tests.
 *
 * Every service pays the same fare. Only La Paz and San Salvador start free.
 */

export interface Municipality {
  id: string;
  dept: string;
  /** Its place inside the department: Norte, Centro... */
  part: string;
  name: string;
  /** Starting fare, before any change in the Studio. */
  cents: number;
}

const dept = (name: string, id: string, dollars: number, parts: string[]): Municipality[] =>
  parts.map((part) => ({ id: `${id}-${part.toLowerCase()}`, dept: name, part, name: `${name} ${part}`, cents: dollars * 100 }));

/**
 * The 44 municipalities in force since May 1, 2024 (Decreto Legislativo 762),
 * with the fares agreed with Michael on Dec 24, 2026: each starts with the
 * price of its department.
 */
export const MUNICIPALITIES: Municipality[] = [
  ...dept('La Paz', 'la-paz', 0, ['Oeste', 'Centro', 'Este']),
  ...dept('San Salvador', 'san-salvador', 0, ['Norte', 'Oeste', 'Este', 'Centro', 'Sur']),
  ...dept('La Libertad', 'la-libertad', 20, ['Norte', 'Centro', 'Oeste', 'Este', 'Costa', 'Sur']),
  ...dept('San Vicente', 'san-vicente', 20, ['Norte', 'Sur']),
  ...dept('Cuscatlán', 'cuscatlan', 20, ['Norte', 'Sur']),
  ...dept('Usulután', 'usulutan', 20, ['Norte', 'Este', 'Oeste']),
  ...dept('Sonsonate', 'sonsonate', 40, ['Norte', 'Centro', 'Este', 'Oeste']),
  ...dept('Santa Ana', 'santa-ana', 40, ['Norte', 'Centro', 'Este', 'Oeste']),
  ...dept('Ahuachapán', 'ahuachapan', 40, ['Norte', 'Centro', 'Sur']),
  ...dept('Chalatenango', 'chalatenango', 40, ['Norte', 'Centro', 'Sur']),
  ...dept('Cabañas', 'cabanas', 40, ['Este', 'Oeste']),
  ...dept('San Miguel', 'san-miguel', 40, ['Norte', 'Centro', 'Oeste']),
  ...dept('Morazán', 'morazan', 60, ['Norte', 'Sur']),
  ...dept('La Unión', 'la-union', 60, ['Norte', 'Sur']),
];

/** The municipalities under their departments, in the order they are shown. */
export const BY_DEPARTMENT = [...new Set(MUNICIPALITIES.map((m) => m.dept))].map((name) => ({ name, places: MUNICIPALITIES.filter((m) => m.dept === name) }));

/** What the Studio edits, by municipality id. */
export type TravelSettings = Record<string, { cents: number }>;

/** Merge stored settings over the defaults and keep every fare in a sane range. */
export function normalizeTravel(raw: unknown): TravelSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TravelSettings>;
  return Object.fromEntries(
    MUNICIPALITIES.map((m) => {
      // Fares were saved by department for a short time (Dec 24, 2026)
      const p = r[m.id] ?? r[m.id.slice(0, m.id.lastIndexOf('-'))];
      const cents = typeof p?.cents === 'number' && Number.isFinite(p.cents) ? Math.round(Math.min(1_000_000, Math.max(0, p.cents))) : m.cents;
      return [m.id, { cents }];
    }),
  );
}

/** The starting fares until Dec 24, 2026, by the ones that replaced them. */
const BEFORE: Record<number, number> = { 2000: 1000, 4000: 2000, 6000: 4000 };

/** Saved fares that still had the old starting price move to the new one; any other fare was typed in the Studio and stays. */
export function raiseFares(raw: unknown): TravelSettings {
  const t = normalizeTravel(raw);
  return Object.fromEntries(MUNICIPALITIES.map((m) => [m.id, { cents: t[m.id].cents === BEFORE[m.cents] ? m.cents : t[m.id].cents }]));
}

/** San Salvador is always free (Michael, Dec 24, 2026), whatever was saved before. */
export const freeSanSalvador = (raw: unknown): TravelSettings => ({
  ...normalizeTravel(raw),
  ...Object.fromEntries(MUNICIPALITIES.filter((m) => m.dept === 'San Salvador').map((m) => [m.id, { cents: 0 }])),
});

export const fareOf = (id: string, t: TravelSettings) => t[id]?.cents ?? 0;

/** The public list: departments that are free in every municipality, then the fare of each municipality in the rest. */
export function travelList(t: TravelSettings): { free: string[]; paid: { dept: string; places: { id: string; part: string; cents: number }[] }[] } {
  const rows = BY_DEPARTMENT.map((d) => ({ dept: d.name, places: d.places.map((m) => ({ id: m.id, part: m.part, cents: fareOf(m.id, t) })) }));
  const isFree = (r: (typeof rows)[number]) => r.places.every((p) => p.cents === 0);
  return { free: rows.filter(isFree).map((r) => r.dept), paid: rows.filter((r) => !isFree(r)) };
}

/* ---- the travel line of a quote ------------------------------------------ */

const LINE = 'traslado:';

/** serviceId of a quote's travel line: it remembers the municipality. */
export const travelLineId = (id: string) => LINE + id;

/** The municipality of a travel line, or null for any other line. */
export const travelLinePlace = (serviceId: string | null) => (serviceId?.startsWith(LINE) ? serviceId.slice(LINE.length) : null);
