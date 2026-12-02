/*
 * Shapes shared by the Studio (server and client components) and the client's
 * quote page. No database or server-only imports here.
 */
import type { PriceMode, PriceUnit, ServiceKind } from './catalog-seed.ts';
import { workParts, type CostSettings, type HoursPart, type Lang, type LineKind, type WorkSpec } from './pricing.ts';

export interface Service {
  id: string;
  group: string;
  kind: ServiceKind;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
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
  sort: number;
}

export interface ValueNote {
  id: string;
  titleEs: string;
  titleEn: string;
  textEs: string;
  textEn: string;
  sort: number;
}

export interface NoteSnap {
  titleEs: string;
  titleEn: string;
  textEs: string;
  textEn: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  lang: Lang;
  notes: string;
}

export interface QuoteLine {
  kind: LineKind;
  serviceId: string | null;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  includesEs: string;
  includesEn: string;
  qty: number;
  unitCents: number;
  unit: PriceUnit;
  /** Hours for one unit, part by part. */
  parts: HoursPart[];
  notes: NoteSnap[];
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined';

export interface Quote {
  id: string;
  number: string;
  token: string;
  client: Client | null;
  lang: Lang;
  status: QuoteStatus;
  version: number;
  title: string;
  eventDate: string | null;
  place: string;
  message: string;
  validUntil: string | null;
  depositPercent: number;
  totalCents: number;
  sentAt: string | null;
  openedAt: string | null;
  openCount: number;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lines: QuoteLine[];
}

/** Pick the language, falling back to Spanish when the English text is empty. */
export const bi = (es: string, en: string, lang: Lang) => (lang === 'en' && en.trim() ? en : es);

export const splitLines = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

/** A quote line from a catalog service: a snapshot of its text, price, hours and notes. */
export function lineFromService(s: Service, notes: ValueNote[], costs: CostSettings): QuoteLine {
  return {
    kind: 'item',
    serviceId: s.id,
    nameEs: s.nameEs,
    nameEn: s.nameEn,
    descEs: s.descEs,
    descEn: s.descEn,
    includesEs: s.includesEs,
    includesEn: s.includesEn,
    qty: 1,
    unitCents: s.priceCents,
    unit: s.unit,
    parts: workParts(s.work, costs),
    notes: s.noteIds
      .map((id) => notes.find((n) => n.id === id))
      .filter((n): n is ValueNote => !!n)
      .map(({ titleEs, titleEn, textEs, textEn }) => ({ titleEs, titleEn, textEs, textEn })),
  };
}

export const UNIT_LABEL: Record<PriceUnit, Record<Lang, string>> = {
  flat: { es: '', en: '' },
  month: { es: 'al mes', en: 'a month' },
  each: { es: 'c/u', en: 'each' },
  hour: { es: 'por hora', en: 'per hour' },
};

/** The client's private page: /cotizacion/{token} in Spanish, /en/quote/{token} in English. */
export const quotePath = (token: string, lang: Lang) => (lang === 'en' ? `/en/quote/${token}` : `/cotizacion/${token}`);
