/*
 * The main coverages each have their own page (/servicios/bodas …).
 * The slug changes with the language, so switching language maps it too.
 */
import type { Lang } from '@/lib/pricing';

export const COVERAGES = [
  { id: 'bodas', es: 'bodas', en: 'weddings' },
  { id: 'xv', es: 'xv-anos', en: 'quinceaneras' },
  { id: 'eventos', es: 'eventos', en: 'events' },
  // shows once its packages are added in the Studio
  { id: 'retratos', es: 'retratos', en: 'portraits' },
] as const;

export type CoverageId = (typeof COVERAGES)[number]['id'];

export const isCoverage = (group: string): group is CoverageId => COVERAGES.some((c) => c.id === group);

export const coverageSlug = (id: CoverageId, lang: Lang) => COVERAGES.find((c) => c.id === id)![lang];

/** The coverage a slug names, in either language. */
export const coverageFromSlug = (slug: string) => COVERAGES.find((c) => c.es === slug || c.en === slug) ?? null;

/** The same page in the other language: a coverage slug is translated, other params pass as they are. */
export const translateSlug = (slug: string, to: Lang) => {
  const c = coverageFromSlug(slug);
  return c ? c[to] : slug;
};

/** A coverage name inside a sentence: 'bodas', 'eventos', but 'XV años' keeps its capitals. */
export const inSentence = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));
