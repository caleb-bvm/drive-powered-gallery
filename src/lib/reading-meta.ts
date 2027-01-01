/* The title, description and languages of the services, about and terms pages, the same in both interfaces. */
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { getContent } from '@/lib/content';
import { coverageFromSlug, inSentence } from '@/lib/coverage';

type Params = { params: Promise<{ locale: string }> };

export async function servicesMeta({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  const [t, content] = await Promise.all([getTranslations({ locale, namespace: 'services' }), getContent()]);
  return {
    title: t(content.servicesOff?.prices ? 'titlePlain' : 'title'),
    alternates: { languages: { es: '/services', en: '/en/services' } },
  };
}

export async function coverageMeta({ params }: { params: Promise<{ locale: string; coverage: string }> }): Promise<Metadata> {
  const { locale, coverage } = await params;
  const c = coverageFromSlug(coverage);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: 'services' });
  const g = SERVICE_GROUPS.find((x) => x.id === c.id)!;
  return {
    title: locale === 'en' ? g.en : g.es,
    description: t('coverageTitle', {
      group: inSentence(locale === 'en' ? g.en : g.es),
    }),
    alternates: {
      languages: { es: `/services/${c.slug}`, en: `/en/services/${c.slug}` },
    },
  };
}

export async function aboutMeta({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'aboutPage' });
  return {
    title: t('title'),
    alternates: { languages: { es: '/about', en: '/en/about' } },
  };
}

export async function termsMeta({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('termsTitle') };
}
