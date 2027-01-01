import { setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { aboutMeta } from '@/lib/reading-meta';
import { About } from '@/components/site/About';
import { SiteFooter } from '@/components/site/SiteFooter';

export const generateMetadata = aboutMeta;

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
