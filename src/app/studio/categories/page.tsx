import { requireAdminPage } from '@/lib/admin';
import { categoryUsage, customCategories } from '@/lib/categories-db';
import { BUILTIN_CATEGORIES } from '@/lib/categories';
import { Page } from '@/components/m3/Page';
import { CategoriesEditor } from '@/components/studio/CategoriesEditor';

export const metadata = { title: 'Categories' };

export default async function CategoriesPage() {
  await requireAdminPage();
  const [custom, usage] = await Promise.all([customCategories(), categoryUsage()]);
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Categories</h1>
          <p className="t-body-l">The kinds of shoots you can pick for an album. The client sees the name on their gallery, in Spanish or English.</p>
        </div>
      </header>
      <CategoriesEditor builtin={BUILTIN_CATEGORIES} initial={custom} usage={usage} />
    </Page>
  );
}
