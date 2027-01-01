import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { Page } from '@/components/m3/Page';
import { Terms } from '@/components/m3/services/Terms';
import { Footer } from '@/components/m3/site/Footer';
import { termsMeta } from '@/lib/reading-meta';
import '@/components/m3/services/terms.css';

export const generateMetadata = termsMeta;

/* The terms as Caleb has set them: prices, deposit (refundable), delivery, travel. */
export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tm, all] = await Promise.all([getTranslations('terms'), getTranslations('m3.terms'), getMessages()]);
  const { terms, m3 } = all as unknown as { terms: { items: string[] }; m3: { terms: { names: string[] } } };
  return (
    <Page>
      <article className="c-terms">
        <header>
          <h1 className="t-display-l em">{t('title')}</h1>
          <p className="t-lede muted">{t('contact')}</p>
        </header>
        <Terms label={tm('index')} items={terms.items.map((text, i) => ({ text, name: m3.terms.names[i] ?? `${i + 1}` }))} />
      </article>
      <Footer />
    </Page>
  );
}
