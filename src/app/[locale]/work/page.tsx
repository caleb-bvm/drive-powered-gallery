import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { WorkSpread } from '@/components/site/WorkSpread';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: t('workTitle'),
    alternates: { languages: { es: '/portafolio', en: '/en/work' } },
  };
}

/** Every piece of the selected work. */
export default async function WorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const c = await getContent();
  const intro = pick(c.work.intro, locale);
  return (
    <main className="view-in">
      <section className="gut pagetop" id="series">
        <div className="sechead">
          <h1>{t('workTitle')}</h1>
          {intro && <p>{intro}</p>}
        </div>
        <WorkSpread pieces={c.work.pieces} />
      </section>
      <SiteFooter />
    </main>
  );
}
