import { setRequestLocale } from 'next-intl/server';
import { AccessView } from '@/components/site/AccessView';
import { getContent } from '@/lib/content';
import { accessMeta } from '@/lib/private-meta';

export const generateMetadata = accessMeta;

export default async function AccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ s?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = await getContent();
  const { s } = await searchParams;
  return <AccessView phone={c.contact.phone} ended={s === 'ended'} />;
}
