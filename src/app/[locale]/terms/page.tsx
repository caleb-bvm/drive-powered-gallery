import type { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('termsTitle') };
}

/* The terms as Caleb has set them: prices, deposit (refundable), delivery, travel. */
export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('terms');
  const items = ((await getMessages()) as { terms: { items: string[] } }).terms.items;
  return (
    <>
      <main className="terms gut view-in">
        <h1>{t('title')}</h1>
        <ol>
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
        <p>{t('contact')}</p>
      </main>
      <SiteFooter />
    </>
  );
}
