/*
 * Travel fares by department, leaving from San Pedro Masahuat (La Paz).
 * Pure functions only (no database, no server-only imports): shared by the
 * Studio, the public site and the tests.
 *
 * Every service uses the same fare. Weddings, XV and events also travel free
 * in some departments. Departments with the same fare are shown as one zone.
 */

export interface Department {
  id: string;
  name: string;
  cents: number;
  /** Weddings, XV and events pay nothing here. */
  free: boolean;
}

/**
 * Agreed with Michael on Dec 13, 2026; the farthest zone went from $30 to $40
 * on Dec 24, 2026. The free departments are the Central and Paracentral zones.
 */
export const DEPARTMENTS: Department[] = [
  { id: 'la-paz', name: 'La Paz', cents: 0, free: true },
  { id: 'san-salvador', name: 'San Salvador', cents: 1000, free: true },
  { id: 'la-libertad', name: 'La Libertad', cents: 1000, free: true },
  { id: 'san-vicente', name: 'San Vicente', cents: 1000, free: true },
  { id: 'cuscatlan', name: 'Cuscatlán', cents: 1000, free: true },
  { id: 'usulutan', name: 'Usulután', cents: 1000, free: false },
  { id: 'sonsonate', name: 'Sonsonate', cents: 2000, free: false },
  { id: 'santa-ana', name: 'Santa Ana', cents: 2000, free: false },
  { id: 'ahuachapan', name: 'Ahuachapán', cents: 2000, free: false },
  { id: 'chalatenango', name: 'Chalatenango', cents: 2000, free: true },
  { id: 'cabanas', name: 'Cabañas', cents: 2000, free: true },
  { id: 'san-miguel', name: 'San Miguel', cents: 2000, free: false },
  { id: 'morazan', name: 'Morazán', cents: 4000, free: false },
  { id: 'la-union', name: 'La Unión', cents: 4000, free: false },
];

/** What the Studio edits, by department id. */
export type TravelSettings = Record<string, { cents: number; free: boolean }>;

/** Merge stored settings over the defaults and keep every fare in a sane range. */
export function normalizeTravel(raw: unknown): TravelSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TravelSettings>;
  return Object.fromEntries(
    DEPARTMENTS.map((d) => {
      const p = r[d.id];
      const cents = typeof p?.cents === 'number' && Number.isFinite(p.cents) ? Math.round(Math.min(1_000_000, Math.max(0, p.cents))) : d.cents;
      return [d.id, { cents, free: typeof p?.free === 'boolean' ? p.free : d.free }];
    }),
  );
}

export type TravelKind = 'portrait' | 'event';

export function fareOf(id: string, kind: TravelKind, t: TravelSettings): number {
  const p = t[id];
  return !p || (kind === 'event' && p.free) ? 0 : p.cents;
}

/** Travel for a quote. One with only portraits pays as a portrait; anything else pays as an event. `groups` are the groups of its packages. */
export const quoteFare = (id: string, groups: string[], t: TravelSettings) =>
  fareOf(id, groups.length > 0 && groups.every((g) => g === 'retratos') ? 'portrait' : 'event', t);

/** The public list: departments together by fare, cheapest first. */
export function travelZones(kind: TravelKind, t: TravelSettings): { cents: number; departments: string[] }[] {
  const by = new Map<number, string[]>();
  for (const d of DEPARTMENTS) {
    const cents = fareOf(d.id, kind, t);
    by.set(cents, [...(by.get(cents) ?? []), d.name]);
  }
  return [...by].sort(([a], [b]) => a - b).map(([cents, departments]) => ({ cents, departments }));
}

/* ---- the travel line of a quote ------------------------------------------ */

const LINE = 'traslado:';

/** serviceId of a quote's travel line: it remembers the department. */
export const travelLineId = (id: string) => LINE + id;

/** The department of a travel line, or null for any other line. */
export const travelLinePlace = (serviceId: string | null) => (serviceId?.startsWith(LINE) ? serviceId.slice(LINE.length) : null);
