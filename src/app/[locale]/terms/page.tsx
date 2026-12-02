import type { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('termsTitle') };
}

/* Placeholder terms built from what Michael has decided so far. The full text is being written separately. */
export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('terms');
  const items = ((await getMessages()) as { terms: { items: string[] } }).terms.items;
  return (
    <main className="terms gut view-in">
      <h1>{t('title')}</h1>
      <p className="small">{t('draft')}</p>
      <ol>
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      <p>{t('contact')}</p>
    </main>
  );
}
