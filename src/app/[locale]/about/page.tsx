import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { About } from '@/components/site/About';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'aboutPage' });
  return {
    title: t('title'),
    alternates: { languages: { es: '/sobre-mi', en: '/en/about' } },
  };
}

/** Caleb's story, whole. */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = await getContent();
  return (
    <main className="aboutmain view-in">
      <About c={c} full />
      <SiteFooter />
    </main>
  );
}
