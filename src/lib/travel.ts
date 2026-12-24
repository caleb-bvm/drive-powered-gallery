/*
 * Travel fares by municipality, leaving from San Pedro Masahuat (La Paz).
 * Pure functions only (no database, no server-only imports): shared by the
 * Studio, the public site and the tests.
 *
 * A fare is the fuel for the round trip, rounded up to a whole dollar. Fuel
 * price, consumption, distances and fares are edited in the Studio.
 */

/** Litres in a US gallon, how fuel is sold in El Salvador. */
export const LITRES_PER_GALLON = 3.785411784;

export interface Municipality {
  id: string;
  dept: string;
  /** Its place inside the department: Norte, Centro... */
  part: string;
  /** The town the distance is measured to. */
  seat: string;
  /** One way by road, in km. */
  km: number;
}

const list = (dept: string, id: string, rows: [part: string, seat: string, km: number][]): Municipality[] =>
  rows.map(([part, seat, km]) => ({ id: `${id}-${part.toLowerCase()}`, dept, part, seat, km }));

/**
 * The 44 municipalities in force since May 1, 2024 (Decreto Legislativo 762).
 * The decree names a seat only for each department, so the others use the town
 * where the municipal government works, or the main town. Road distances come
 * from OpenStreetMap routes, measured on Dec 24, 2026.
 */
export const MUNICIPALITIES: Municipality[] = [
  ...list('Ahuachapán', 'ahuachapan', [['Norte', 'Atiquizaya', 124], ['Centro', 'Ahuachapán', 135], ['Sur', 'Cara Sucia', 151]]),
  ...list('Santa Ana', 'santa-ana', [['Norte', 'Metapán', 153], ['Centro', 'Santa Ana', 106], ['Este', 'El Congo', 91], ['Oeste', 'Chalchuapa', 115]]),
  ...list('Sonsonate', 'sonsonate', [['Norte', 'Nahuizalco', 110], ['Centro', 'Sonsonate', 106], ['Este', 'Izalco', 99], ['Oeste', 'Acajutla', 123]]),
  ...list('Chalatenango', 'chalatenango', [['Norte', 'La Palma', 127], ['Centro', 'Nueva Concepción', 111], ['Sur', 'Chalatenango', 121]]),
  ...list('La Libertad', 'la-libertad', [['Norte', 'Quezaltepeque', 64], ['Centro', 'San Juan Opico', 81], ['Oeste', 'Lourdes, Colón', 64], ['Este', 'Antiguo Cuscatlán', 47], ['Costa', 'Puerto de La Libertad', 39], ['Sur', 'Santa Tecla', 52]]),
  ...list('San Salvador', 'san-salvador', [['Norte', 'Aguilares', 76], ['Oeste', 'Apopa', 56], ['Este', 'Ilopango', 38], ['Centro', 'San Salvador', 42], ['Sur', 'Santo Tomás', 31]]),
  ...list('Cuscatlán', 'cuscatlan', [['Norte', 'Suchitoto', 74], ['Sur', 'Cojutepeque', 35]]),
  ...list('La Paz', 'la-paz', [['Oeste', 'San Luis Talpa', 14], ['Centro', 'Santiago Nonualco', 18], ['Este', 'Zacatecoluca', 25]]),
  ...list('Cabañas', 'cabanas', [['Este', 'Sensuntepeque', 92], ['Oeste', 'Ilobasco', 56]]),
  ...list('San Vicente', 'san-vicente', [['Norte', 'Apastepeque', 52], ['Sur', 'San Vicente', 49]]),
  ...list('Usulután', 'usulutan', [['Norte', 'Santiago de María', 95], ['Este', 'Usulután', 80], ['Oeste', 'Jiquilisco', 67]]),
  ...list('San Miguel', 'san-miguel', [['Norte', 'Ciudad Barrios', 139], ['Centro', 'San Miguel', 132], ['Oeste', 'Chinameca', 115]]),
  ...list('Morazán', 'morazan', [['Norte', 'Perquín', 200], ['Sur', 'San Francisco Gotera', 161]]),
  ...list('La Unión', 'la-union', [['Norte', 'Santa Rosa de Lima', 170], ['Sur', 'La Unión', 171]]),
];

export const DEPARTMENTS = [...new Set(MUNICIPALITIES.map((m) => m.dept))];

/** Central and Paracentral zones: weddings, XV and events travel free (decided Dec 24, 2026). */
const FREE_DEPARTMENTS = new Set(['San Salvador', 'La Libertad', 'Chalatenango', 'Cuscatlán', 'La Paz', 'Cabañas', 'San Vicente']);

export const municipalityName = (m: Pick<Municipality, 'dept' | 'part'>) => `${m.dept} ${m.part}`;

/** What the Studio edits for one municipality. */
export interface TravelPlace {
  km: number;
  /** A fare typed by hand. Null = calculated from the fuel. */
  fareCents: number | null;
  /** Weddings, XV and events pay nothing here. */
  free: boolean;
}

export interface TravelSettings {
  /** Price of a gallon of fuel, in cents. An average, so fares don't move every week. */
  gallonCents: number;
  litresPer100: number;
  places: Record<string, TravelPlace>;
}

/** Merge stored settings over the defaults and keep every number in a sane range. */
export function normalizeTravel(raw: unknown): TravelSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TravelSettings>;
  const num = (v: unknown, d: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : d);
  const places: Record<string, TravelPlace> = {};
  for (const m of MUNICIPALITIES) {
    const p = r.places?.[m.id];
    places[m.id] = {
      km: num(p?.km, m.km, 1000),
      fareCents: typeof p?.fareCents === 'number' && Number.isFinite(p.fareCents) ? Math.round(num(p.fareCents, 0, 1_000_000)) : null,
      free: typeof p?.free === 'boolean' ? p.free : FREE_DEPARTMENTS.has(m.dept),
    };
  }
  return { gallonCents: Math.round(num(r.gallonCents, 400, 10_000)), litresPer100: num(r.litresPer100, 12, 100), places };
}

/** Fuel for the round trip, in cents, before rounding. */
export const fuelCents = (km: number, t: Pick<TravelSettings, 'gallonCents' | 'litresPer100'>) =>
  ((2 * km * t.litresPer100) / 100 / LITRES_PER_GALLON) * t.gallonCents;

/** The fuel rounded up to a whole dollar. */
export const calculatedFare = (km: number, t: Pick<TravelSettings, 'gallonCents' | 'litresPer100'>) =>
  Math.ceil(Number((fuelCents(km, t) / 100).toFixed(6))) * 100;

/** The fixed fare of a municipality: the one typed in the Studio, or the calculated one. */
export function fareOf(id: string, t: TravelSettings): number {
  const p = t.places[id];
  return p ? (p.fareCents ?? calculatedFare(p.km, t)) : 0;
}

/** What a wedding, XV or event pays for travel. */
export const eventFare = (id: string, t: TravelSettings) => (t.places[id]?.free ? 0 : fareOf(id, t));

/* ---- on-location portraits: by department, agreed on Dec 13, 2026 -------- */

export const TRAVEL_ZONES: { cents: number; departments: string[]; es: string; en: string }[] = [
  { cents: 0, departments: ['La Paz'], es: 'La Paz', en: 'La Paz' },
  {
    cents: 1000,
    departments: ['San Salvador', 'La Libertad', 'San Vicente', 'Cuscatlán', 'Usulután'],
    es: 'San Salvador, La Libertad, San Vicente, Cuscatlán y Usulután',
    en: 'San Salvador, La Libertad, San Vicente, Cuscatlán and Usulután',
  },
  {
    cents: 2000,
    departments: ['Sonsonate', 'Santa Ana', 'Ahuachapán', 'Chalatenango', 'Cabañas', 'San Miguel'],
    es: 'Sonsonate, Santa Ana, Ahuachapán, Chalatenango, Cabañas y San Miguel',
    en: 'Sonsonate, Santa Ana, Ahuachapán, Chalatenango, Cabañas and San Miguel',
  },
  { cents: 3000, departments: ['Morazán', 'La Unión'], es: 'Morazán y La Unión', en: 'Morazán and La Unión' },
];

export function portraitFare(id: string): number {
  const dept = MUNICIPALITIES.find((m) => m.id === id)?.dept;
  return TRAVEL_ZONES.find((z) => dept && z.departments.includes(dept))?.cents ?? 0;
}

/* ---- the travel line of a quote ------------------------------------------ */

const LINE = 'traslado:';

/** serviceId of a quote's travel line: it remembers the municipality. */
export const travelLineId = (id: string) => LINE + id;

/** The municipality of a travel line, or null for any other line. */
export const travelLinePlace = (serviceId: string | null) => (serviceId?.startsWith(LINE) ? serviceId.slice(LINE.length) : null);

/** Travel for a quote. One with only portraits pays their zones; anything else pays as an event. `groups` are the groups of its packages. */
export const quoteFare = (id: string, groups: string[], t: TravelSettings) =>
  groups.length > 0 && groups.every((g) => g === 'retratos') ? portraitFare(id) : eventFare(id, t);

/** The public list for weddings, XV and events: departments that travel free, then the fares of the rest. */
export function eventFares(t: TravelSettings): { free: string[]; paid: { dept: string; places: { part: string; cents: number }[] }[] } {
  const free: string[] = [];
  const paid: { dept: string; places: { part: string; cents: number }[] }[] = [];
  for (const dept of DEPARTMENTS) {
    const places = MUNICIPALITIES.filter((m) => m.dept === dept).map((m) => ({ part: m.part, cents: eventFare(m.id, t) }));
    if (places.every((p) => p.cents === 0)) free.push(dept);
    else paid.push({ dept, places });
  }
  return { free, paid };
}
