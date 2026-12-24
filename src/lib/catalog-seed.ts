/*
 * The services catalog as agreed with Michael on Dec 1, 2026 (services catalog
 * draft). Written to the database once, the first time the Studio or the site
 * reads the catalog; from then on Michael edits it in the Studio.
 */
import type { WorkSpec } from './pricing.ts';

export type ServiceKind = 'package' | 'addon' | 'print' | 'other';
/** fixed: the price is the price. from: "desde $X", the real price is typed per quote (photobook). */
export type PriceMode = 'fixed' | 'from';
/** flat: per job. month: per month. each: per unit (prints). hour: per extra hour. */
export type PriceUnit = 'flat' | 'month' | 'each' | 'hour';

export interface ServiceGroup {
  id: string;
  es: string;
  en: string;
}

export const SERVICE_GROUPS: ServiceGroup[] = [
  { id: 'bodas', es: 'Bodas', en: 'Weddings' },
  { id: 'xv', es: 'XV años', en: 'Quinceañeras' },
  { id: 'eventos', es: 'Eventos', en: 'Events' },
  { id: 'retratos', es: 'Retratos en locación', en: 'On-location portraits' },
  { id: 'contenido', es: 'Contenido para redes', en: 'Social media content' },
  { id: 'extras', es: 'Extras', en: 'Add-ons' },
  { id: 'impresiones', es: 'Impresiones y álbumes', en: 'Prints and albums' },
  { id: 'otros', es: 'Otros', en: 'Other' },
];

export const GROUP_IDS = new Set(SERVICE_GROUPS.map((g) => g.id));

export interface SeedService {
  id: string;
  group: string;
  kind: ServiceKind;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  /** One inclusion per line. */
  includesEs: string;
  includesEn: string;
  priceCents: number;
  priceMode: PriceMode;
  unit: PriceUnit;
  work: WorkSpec;
  noteIds: string[];
  popular: boolean;
  isPublic: boolean;
  active: boolean;
}

export interface SeedNote {
  id: string;
  titleEs: string;
  titleEn: string;
  textEs: string;
  textEn: string;
}

export const SEED_NOTES: SeedNote[] = [
  {
    id: 'sin-limite',
    titleEs: 'Fotos sin límite.',
    titleEn: 'No cap on photos.',
    textEs: 'Te entrego todas las buenas, en promedio unas 100 por cada hora.',
    textEn: 'You get every good one, on average about 100 for each hour.',
  },
  {
    id: 'a-mano',
    titleEs: 'Cada escena se ajusta a mano.',
    titleEn: 'Every scene is adjusted by hand.',
    textEs: 'Luz y color se trabajan escena por escena, y reviso cada foto antes de entregarla.',
    textEn: 'Light and colour are worked scene by scene, and I check every photo before it goes to you.',
  },
  {
    id: 'lo-que-no-ves',
    titleEs: 'Lo que no ves también es trabajo.',
    titleEn: "What you don't see is work too.",
    textEs: 'Antes está la planificación; después, escoger las mejores, editarlas, respaldarlas y preparar tu galería.',
    textEn: 'Before the day there is planning; after it, choosing the best, editing them, backing them up and preparing your gallery.',
  },
  {
    // Still to be confirmed by Michael: not attached to any service until he does.
    id: 'respaldo',
    titleEs: 'Tus fotos quedan respaldadas en la nube',
    titleEn: 'Your photos are backed up to the cloud',
    textEs: 'el mismo día que las descargo de la cámara.',
    textEn: 'the same day I take them off the camera.',
  },
  {
    id: 'traslado',
    titleEs: 'Sin costo de traslado.',
    titleEn: 'No travel charge.',
    textEs: 'El precio es el mismo en toda la Zona Central y Paracentral.',
    textEn: 'The price is the same across the Central and Paracentral zones.',
  },
  {
    id: 'entrega',
    titleEs: 'Entrega en máximo 5 días.',
    titleEn: 'Delivered within 5 days.',
    textEs: 'Si mi agenda está llena, te confirmo la fecha exacta al reservar.',
    textEn: 'If my calendar is full, I confirm the exact date when you book.',
  },
  {
    id: 'galeria',
    titleEs: 'Tu galería privada.',
    titleEn: 'Your private gallery.',
    textEs: 'Ves, eliges favoritas y descargas tus fotos en resolución completa con tu código.',
    textEn: 'View, pick favourites and download your photos in full resolution with your code.',
  },
];

const W = (w: Partial<WorkSpec>): WorkSpec => ({ fixedHours: 0, coverageHours: 0, sessionHours: 0, editedPhotos: null, retouchedPhotos: 0, extraHours: 0, ...w });
const EVENT_NOTES = ['sin-limite', 'a-mano', 'lo-que-no-ves', 'traslado', 'entrega', 'galeria'];
const SESSION_NOTES = ['a-mano', 'lo-que-no-ves', 'traslado', 'entrega', 'galeria'];
export const DELIVERY_ES = 'Galería privada en línea, descarga en resolución completa\nEntrega en máximo 5 días';
export const DELIVERY_EN = 'Private online gallery, full-resolution downloads\nDelivered within 5 days';

const base = { descEs: '', descEn: '', priceMode: 'fixed' as PriceMode, unit: 'flat' as PriceUnit, popular: false, isPublic: true, active: true };

/*
 * On-location portraits, agreed with Michael on 2026-12-13: priced by time,
 * no photo cap, places included by length. Travel inside La Paz is free;
 * farther zones are listed on the portraits page (TRAVEL_ZONES).
 * Added after the first seeding, so ensureCatalog writes them to catalogs
 * that have no portrait services yet.
 */
const PORTRAIT_NOTES = ['sin-limite', 'a-mano', 'lo-que-no-ves', 'entrega', 'galeria'];
const portrait = (
  id: string,
  nameEs: string,
  nameEn: string,
  [es, en]: [string, string],
  cents: number,
  session: number,
  fixed: number,
): SeedService => ({
  ...base,
  id,
  group: 'retratos',
  kind: 'package',
  nameEs,
  nameEn,
  includesEs: `${es}\nTodas las fotos buenas, en promedio unas ${Math.round(session * 100)}\nHasta 6 personas, con los cambios de ropa que quepan en el tiempo\n${DELIVERY_ES}`,
  includesEn: `${en}\nEvery good photo, about ${Math.round(session * 100)} on average\nUp to 6 people, as many outfit changes as fit\n${DELIVERY_EN}`,
  priceCents: cents,
  work: W({ fixedHours: fixed, sessionHours: session, editedPhotos: Math.round(session * 100) }),
  noteIds: PORTRAIT_NOTES,
});

/**
 * Add-ons, prints and social media content: kept for quotes only, never on the site,
 * with no set price. Michael types the price on each quote (Dec 13, 2026).
 */
export const ADDON_GROUPS = ['contenido', 'extras', 'impresiones'];
const variablePrices = (list: SeedService[]) =>
  list.map((s): SeedService => (ADDON_GROUPS.includes(s.group) ? { ...s, priceMode: 'from', priceCents: 0, isPublic: false } : s));

export const PORTRAIT_SERVICES: SeedService[] = variablePrices([
  portrait('retrato-corto', 'Retrato corto', 'Short portrait', ['30 minutos de sesión en 1 lugar', '30-minute session in 1 place'], 4000, 0.5, 0.75),
  portrait('retrato', 'Retrato', 'Portrait', ['1 hora de sesión, hasta 2 lugares', '1-hour session, up to 2 places'], 6500, 1, 1),
  portrait('retrato-extendido', 'Retrato extendido', 'Extended portrait', ['2 horas de sesión, hasta 3 lugares', '2-hour session, up to 3 places'], 10500, 2, 1.25),
  {
    ...base,
    id: 'extra-lugar',
    group: 'extras',
    kind: 'addon',
    nameEs: 'Lugar adicional',
    nameEn: 'Extra place',
    descEs: 'Para retratos en locación.',
    descEn: 'For on-location portraits.',
    includesEs: 'Un lugar más dentro de la misma sesión',
    includesEn: 'One more place within the same session',
    priceCents: 1000,
    work: W({ extraHours: 0.5 }),
    noteIds: [],
  },
]);

/** Travel for on-location portraits, leaving from San Pedro Masahuat (La Paz). Other coverages travel free in the Central and Paracentral zones. */
export const TRAVEL_ZONES: { cents: number; es: string; en: string }[] = [
  { cents: 0, es: 'La Paz', en: 'La Paz' },
  { cents: 1000, es: 'San Salvador, La Libertad, San Vicente, Cuscatlán y Usulután', en: 'San Salvador, La Libertad, San Vicente, Cuscatlán and Usulután' },
  { cents: 2000, es: 'Sonsonate, Santa Ana, Ahuachapán, Chalatenango, Cabañas y San Miguel', en: 'Sonsonate, Santa Ana, Ahuachapán, Chalatenango, Cabañas and San Miguel' },
  { cents: 3000, es: 'Morazán y La Unión', en: 'Morazán and La Unión' },
];

export const SEED_SERVICES: SeedService[] = variablePrices([
  /* ---- weddings: 3 fixed hours (planning, setup, backup, delivery) */
  {
    ...base,
    id: 'boda-esencial',
    group: 'bodas',
    kind: 'package',
    nameEs: 'Esencial',
    nameEn: 'Essential',
    includesEs: `3 horas de cobertura\nTodas las fotos buenas, en promedio unas 300\n${DELIVERY_ES}`,
    includesEn: `3 hours of coverage\nEvery good photo, about 300 on average\n${DELIVERY_EN}`,
    priceCents: 20000,
    work: W({ fixedHours: 3, coverageHours: 3 }),
    noteIds: EVENT_NOTES,
  },
  {
    ...base,
    id: 'boda-clasica',
    group: 'bodas',
    kind: 'package',
    nameEs: 'Clásica',
    nameEn: 'Classic',
    includesEs: `5 horas de cobertura\nTodas las fotos buenas, en promedio unas 500\n${DELIVERY_ES}`,
    includesEn: `5 hours of coverage\nEvery good photo, about 500 on average\n${DELIVERY_EN}`,
    priceCents: 29500,
    popular: true,
    work: W({ fixedHours: 3, coverageHours: 5 }),
    noteIds: EVENT_NOTES,
  },
  {
    ...base,
    id: 'boda-completa',
    group: 'bodas',
    kind: 'package',
    nameEs: 'Completa',
    nameEn: 'Complete',
    includesEs: `8 horas de cobertura\nSesión previa a la boda de 2 horas, unos 60 retratos retocados\nTodas las fotos buenas, en promedio unas 800 del día\n${DELIVERY_ES}`,
    includesEn: `8 hours of coverage\n2-hour pre-wedding session, about 60 retouched portraits\nEvery good photo, about 800 from the day on average\n${DELIVERY_EN}`,
    priceCents: 54500,
    work: W({ fixedHours: 5, coverageHours: 8, sessionHours: 2, retouchedPhotos: 60 }),
    noteIds: EVENT_NOTES,
  },
  /* ---- XV */
  {
    ...base,
    id: 'xv-sesion',
    group: 'xv',
    kind: 'package',
    nameEs: 'Sesión XV',
    nameEn: 'XV session',
    includesEs: `Sesión de 2 horas\nUnos 60 retratos retocados\n${DELIVERY_ES}`,
    includesEn: `2-hour session\nAbout 60 retouched portraits\n${DELIVERY_EN}`,
    priceCents: 14000,
    work: W({ fixedHours: 3, sessionHours: 2, retouchedPhotos: 60 }),
    noteIds: SESSION_NOTES,
  },
  {
    ...base,
    id: 'xv-fiesta',
    group: 'xv',
    kind: 'package',
    nameEs: 'Fiesta',
    nameEn: 'Party',
    includesEs: `4 horas de la fiesta\nTodas las fotos buenas, en promedio unas 400\n${DELIVERY_ES}`,
    includesEn: `4 hours of the party\nEvery good photo, about 400 on average\n${DELIVERY_EN}`,
    priceCents: 24500,
    popular: true,
    work: W({ fixedHours: 3, coverageHours: 4 }),
    noteIds: EVENT_NOTES,
  },
  {
    ...base,
    id: 'xv-completa',
    group: 'xv',
    kind: 'package',
    nameEs: 'Completa',
    nameEn: 'Complete',
    includesEs: `Sesión XV de 2 horas, unos 60 retratos retocados\n6 horas de la fiesta\nTodas las fotos buenas, en promedio unas 600 de la fiesta\n${DELIVERY_ES}`,
    includesEn: `2-hour XV session, about 60 retouched portraits\n6 hours of the party\nEvery good photo, about 600 from the party on average\n${DELIVERY_EN}`,
    priceCents: 46000,
    work: W({ fixedHours: 5, coverageHours: 6, sessionHours: 2, retouchedPhotos: 60 }),
    noteIds: EVENT_NOTES,
  },
  /* ---- other events: 2 fixed hours, minimum 2 hours */
  ...[2, 3, 4].map(
    (h): SeedService => ({
      ...base,
      id: `evento-${h}h`,
      group: 'eventos',
      kind: 'package',
      nameEs: `Evento ${h} h`,
      nameEn: `Event ${h} h`,
      descEs: 'Cumpleaños, bautizos, graduaciones, baby showers, eventos de empresa.',
      descEn: 'Birthdays, baptisms, graduations, baby showers, company events.',
      includesEs: `${h} horas de cobertura\nTodas las fotos buenas, en promedio unas ${h * 100}\n${DELIVERY_ES}`,
      includesEn: `${h} hours of coverage\nEvery good photo, about ${h * 100} on average\n${DELIVERY_EN}`,
      priceCents: { 2: 13500, 3: 18000, 4: 22500 }[h as 2 | 3 | 4],
      popular: h === 3,
      work: W({ fixedHours: 2, coverageHours: h }),
      noteIds: EVENT_NOTES,
    }),
  ),
  /* ---- social media content, per month. Reels only on request, quoted apart. */
  {
    ...base,
    id: 'contenido-basico',
    group: 'contenido',
    kind: 'package',
    nameEs: 'Contenido Básico',
    nameEn: 'Content Basic',
    descEs: 'Reels solo bajo pedido, se cotizan aparte.',
    descEn: 'Reels only on request, quoted separately.',
    includesEs: '1 sesión de 2 horas al mes\n30 fotos retocadas',
    includesEn: '1 two-hour session a month\n30 retouched photos',
    priceCents: 13000,
    unit: 'month',
    work: W({ fixedHours: 3, sessionHours: 2, retouchedPhotos: 30 }),
    noteIds: ['a-mano', 'traslado'],
  },
  {
    ...base,
    id: 'contenido-plus',
    group: 'contenido',
    kind: 'package',
    nameEs: 'Contenido Plus',
    nameEn: 'Content Plus',
    descEs: 'Reels solo bajo pedido, se cotizan aparte.',
    descEn: 'Reels only on request, quoted separately.',
    includesEs: '2 sesiones de 2 horas al mes\n60 fotos retocadas',
    includesEn: '2 two-hour sessions a month\n60 retouched photos',
    priceCents: 26000,
    unit: 'month',
    work: W({ fixedHours: 6, sessionHours: 4, retouchedPhotos: 60 }),
    noteIds: ['a-mano', 'traslado'],
  },
  ...PORTRAIT_SERVICES,
  /* ---- add-ons */
  {
    ...base,
    id: 'extra-hora',
    group: 'extras',
    kind: 'addon',
    nameEs: 'Hora extra',
    nameEn: 'Extra hour',
    includesEs: '1 hora más de cobertura\nEn promedio unas 100 fotos más',
    includesEn: '1 more hour of coverage\nAbout 100 more photos on average',
    priceCents: 4500,
    unit: 'hour',
    work: W({ coverageHours: 1 }),
    noteIds: [],
  },
  {
    ...base,
    id: 'extra-sesion-previa',
    group: 'extras',
    kind: 'addon',
    nameEs: 'Sesión previa',
    nameEn: 'Pre-event session',
    descEs: 'Para bodas y XV.',
    descEn: 'For weddings and XV.',
    includesEs: 'Sesión de 2 horas\nUnos 60 retratos retocados',
    includesEn: '2-hour session\nAbout 60 retouched portraits',
    priceCents: 12000,
    work: W({ fixedHours: 2, sessionHours: 2, retouchedPhotos: 60 }),
    noteIds: [],
  },
  {
    ...base,
    id: 'extra-adelanto',
    group: 'extras',
    kind: 'addon',
    nameEs: 'Adelanto del día',
    nameEn: 'Same-night preview',
    descEs: 'Para bodas y XV.',
    descEn: 'For weddings and XV.',
    includesEs: '10 fotos editadas la misma noche',
    includesEn: '10 edited photos the same night',
    priceCents: 2000,
    work: W({ extraHours: 1 }),
    noteIds: [],
  },
  /* ---- prints, for any package; the client picks photos from their gallery */
  ...(
    [
      ['impresion-8x10', '8x10', 300],
      ['impresion-6x8', '6x8', 100],
      ['impresion-4x6', '4x6', 50],
    ] as const
  ).map(
    ([id, size, cents]): SeedService => ({
      ...base,
      id,
      group: 'impresiones',
      kind: 'print',
      nameEs: `Impresión ${size}`,
      nameEn: `${size} print`,
      descEs: 'Eliges las fotos desde tu galería.',
      descEn: 'You pick the photos from your gallery.',
      includesEs: '',
      includesEn: '',
      priceCents: cents,
      unit: 'each',
      work: W({}),
      noteIds: [],
    }),
  ),
  {
    ...base,
    id: 'fotolibro',
    group: 'impresiones',
    kind: 'print',
    nameEs: 'Fotolibro',
    nameEn: 'Photobook',
    descEs: 'Precio y descripción según el libro que elijas.',
    descEn: 'Price and description depend on the book you choose.',
    includesEs: '',
    includesEn: '',
    priceCents: 3000,
    priceMode: 'from',
    work: W({}),
    noteIds: [],
  },
  /* ---- still open with Michael: hidden until he sets their pricing */
  {
    ...base,
    id: 'film-making',
    group: 'otros',
    kind: 'other',
    nameEs: 'Film making',
    nameEn: 'Film making',
    descEs: 'Pendiente: tiempo de edición por minuto terminado y qué sueles hacer.',
    descEn: 'Pending: editing time per finished minute and what you usually make.',
    includesEs: '',
    includesEn: '',
    priceCents: 0,
    isPublic: false,
    active: false,
    work: W({}),
    noteIds: [],
  },
  {
    ...base,
    id: 'street',
    group: 'otros',
    kind: 'other',
    nameEs: 'Street',
    nameEn: 'Street',
    descEs: 'Pendiente: sesiones de retrato en estilo street, impresiones o ambas.',
    descEn: 'Pending: street-style portrait sessions, prints, or both.',
    includesEs: '',
    includesEn: '',
    priceCents: 0,
    isPublic: false,
    active: false,
    work: W({}),
    noteIds: [],
  },
]);
