/*
 * What the two interfaces share of the portfolio pages: their words for search
 * engines, and how a series is found.
 */
import 'server-only';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getContent } from './content';
import { hasSeries, pick } from './content-types';

export async function portfolioMetadata(locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: t('workTitle'),
    alternates: { languages: { es: '/portfolio', en: '/en/portfolio' } },
  };
}

/** A series by its address. */
export async function findSeries(slug: string) {
  const c = await getContent();
  const piece = c.work.pieces.find((p) => hasSeries(p) && p.slug === slug);
  return piece && hasSeries(piece) ? piece : null;
}

export async function seriesMetadata(locale: string, slug: string): Promise<Metadata> {
  const piece = await findSeries(slug);
  if (!piece) return {};
  return {
    title: pick(piece.title, locale),
    description: pick(piece.intro, locale) || pick(piece.meta, locale),
    alternates: { languages: { es: `/portfolio/${slug}`, en: `/en/portfolio/${slug}` } },
  };
}
