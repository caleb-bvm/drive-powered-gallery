import { requireAdminPage } from '@/lib/admin';
import { NewAlbumForm } from '@/components/studio/NewAlbumForm';
import { env } from '@/lib/env';
import { allCategories } from '@/lib/categories-db';
import { listClients } from '@/lib/quotes';
import { savedPalettes } from '@/lib/palettes-db';

export const metadata = { title: 'New album' };

export default async function NewAlbumPage() {
  await requireAdminPage();
  const [categories, palettes, clients] = await Promise.all([allCategories(), savedPalettes(), listClients()]);
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>New album</h1>
        </div>
      </div>
      <NewAlbumForm driveMode={env.driveMode} categories={categories} palettes={palettes} clients={clients.map(({ name, email }) => ({ name, email }))} />
    </main>
  );
}
