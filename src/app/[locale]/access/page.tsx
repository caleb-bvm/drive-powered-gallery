import { setRequestLocale } from 'next-intl/server';
import { Access } from '@/components/m3/access/Access';
import { Page } from '@/components/m3/Page';
import { getContent } from '@/lib/content';
import { accessMeta } from '@/lib/private-meta';
import '@/components/m3/access/access.css';

export const generateMetadata = accessMeta;

/** Where a client opens their gallery, with their code or with the link that brings it. */
export default async function AccessPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ s?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [c, { s }] = await Promise.all([getContent(), searchParams]);
  return (
    <Page className="k-page">
      <Access phone={c.contact.phone} ended={s === 'ended'} photo={c.hero.slides[0]?.img ?? null} />
    </Page>
  );
}
