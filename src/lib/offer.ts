/* What the services pages of both interfaces say about each coverage: which there are, their line, what each package includes. */
import { getTranslations } from 'next-intl/server';
import { DELIVERY_EN, DELIVERY_ES, SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES, coverageSlug, type CoverageId } from '@/lib/coverage';
import type { Lang } from '@/lib/pricing';
import { bi, splitLines, type Service } from '@/lib/sales-types';

export const groupName = (id: string, lang: Lang) => {
  const g = SERVICE_GROUPS.find((x) => x.id === id);
  return g ? (lang === 'en' ? g.en : g.es) : id;
};

/** Letters in the longest line of a name set on one line, or two when it is long. The CSS sizes the title with it. */
export function lineLength(name: string) {
  const words = name.split(' ');
  if (name.length <= 9 || words.length < 2) return name.length;
  return Math.min(...words.slice(1).map((_, i) => Math.max(words.slice(0, i + 1).join(' ').length, words.slice(i + 1).join(' ').length)));
}

export const cheapest = (list: Service[]) => list.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));

/** The main coverages that have services, in their fixed order. */
export const coverages = (services: Service[]) =>
  COVERAGES.map((c) => ({
    id: c.id,
    list: services.filter((s) => s.group === c.id),
  })).filter((x) => x.list.length);

export const coverageHref = (id: CoverageId) => ({
  pathname: '/services/[coverage]' as const,
  params: { coverage: coverageSlug(id) },
});

/** One line under a coverage: its hours when every package has coverage hours ("3, 5 u 8 horas"), else a written line. */
export async function coverageLine(id: CoverageId, list: Service[], lang: Lang) {
  const t = await getTranslations('services');
  const hours = list.map((s) => s.work.coverageHours);
  if (hours.every((h) => h > 0)) {
    const uniq = [...new Set(hours)].sort((a, b) => a - b).map(String);
    return t('hoursLine', {
      hours: new Intl.ListFormat(lang, { type: 'disjunction' }).format(uniq),
    });
  }
  return t.has(`lines.${id}`) ? t(`lines.${id}`) : new Intl.ListFormat(lang, { type: 'disjunction' }).format(list.map((s) => bi(s.nameEs, s.nameEn, lang)));
}

/** What a package includes, without the two delivery lines every coverage shares (they sit in the figures band). */
export const ownLines = (s: Service, lang: Lang) => {
  const shared = new Set(splitLines(lang === 'en' ? DELIVERY_EN : DELIVERY_ES));
  return splitLines(bi(s.includesEs, s.includesEn, lang)).filter((l) => !shared.has(l));
};
