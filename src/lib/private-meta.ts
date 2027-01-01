/* Title and robots of the pages a client opens from an email, the same in both interfaces. */
import 'server-only';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { quoteByToken } from '@/lib/quotes';

const hidden = { index: false, follow: false };

export async function accessMeta({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('accessTitle'), robots: hidden };
}

export async function quoteMeta({ params }: { params: Promise<{ locale: string; token: string }> }): Promise<Metadata> {
  const { locale, token } = await params;
  const q = await quoteByToken(token);
  const t = await getTranslations({ locale, namespace: 'quote' });
  return { title: q ? t('metaTitle', { number: q.number }) : t('fallbackTitle'), robots: hidden };
}
