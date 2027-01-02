import { requireAdminPage } from '@/lib/admin';
import { publishedContent } from '@/lib/content';
import { listServices } from '@/lib/catalog';
import { cleanUi } from '@/lib/interface';
import { COVERAGES } from '@/lib/coverage';
import { allCategories } from '@/lib/categories-db';
import { Page } from '@/components/m3/Page';
import { SiteEditor } from '@/components/studio/SiteEditor';

export const metadata = { title: 'Site' };

export default async function SitePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPage();
  const [content, categories, services, { tab }] = await Promise.all([publishedContent(), allCategories(), listServices({ publicOnly: true }), searchParams]);
  return (
    <Page className="s-page ed-page">
      <SiteEditor initial={{ ...content, ui: cleanUi(content.ui) }} categories={categories} initialTab={tab} withPage={COVERAGES.map((c) => c.id).filter((id) => services.some((s) => s.group === id))} />
    </Page>
  );
}
