/*
 * The main coverages each have their own page (/services/weddings …).
 */
export const COVERAGES = [
  { id: 'bodas', slug: 'weddings' },
  { id: 'xv', slug: 'quinceaneras' },
  { id: 'eventos', slug: 'events' },
  // shows once its packages are added in the Studio
  { id: 'retratos', slug: 'portraits' },
] as const;

export type CoverageId = (typeof COVERAGES)[number]['id'];

export const isCoverage = (group: string): group is CoverageId => COVERAGES.some((c) => c.id === group);

export const coverageSlug = (id: CoverageId) => COVERAGES.find((c) => c.id === id)!.slug;

/** The coverage a slug names. */
export const coverageFromSlug = (slug: string) => COVERAGES.find((c) => c.slug === slug) ?? null;

/** A coverage name inside a sentence: 'bodas', 'eventos', but 'XV años' keeps its capitals. */
export const inSentence = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));
