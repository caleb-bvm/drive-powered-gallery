import { requireAdminPage } from '@/lib/admin';
import { getContent } from '@/lib/content';
import { allCategories } from '@/lib/categories-db';
import { coveragePagePhotos } from '@/lib/page-photos';
import { SiteEditor } from '@/components/studio/SiteEditor';

export const metadata = { title: 'Site' };

export default async function SitePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPage();
  const [content, categories, { tab }] = await Promise.all([getContent(), allCategories(), searchParams]);
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Site</h1>
          <p>Edit the public site: cover, work, portfolio, About and contact. Spanish is the main language; leave English empty and it falls back to Spanish.</p>
        </div>
      </div>
      <SiteEditor initial={content} categories={categories} pagePhotos={coveragePagePhotos()} initialTab={tab} />
    </main>
  );
}
