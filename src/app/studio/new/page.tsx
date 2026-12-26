import { requireAdminPage } from '@/lib/admin';
import { NewAlbumForm } from '@/components/studio/NewAlbumForm';
import { env } from '@/lib/env';
import { allCategories } from '@/lib/categories-db';
import { savedPalettes } from '@/lib/palettes-db';

export const metadata = { title: 'New album' };

export default async function NewAlbumPage() {
  await requireAdminPage();
  const [categories, palettes] = await Promise.all([allCategories(), savedPalettes()]);
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>New album</h1>
        </div>
      </div>
      <NewAlbumForm siteUrl={env.siteUrl} driveMode={env.driveMode} categories={categories} palettes={palettes} />
    </main>
  );
}
