import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin';
import { SymArrowBack } from '@/components/m3/icons';
import { BACK, Page } from '@/components/m3/Page';
import { NewAlbumForm } from '@/components/studio/NewAlbumForm';
import { listAlbums } from '@/lib/albums';
import { settings } from '@/lib/settings';
import { allCategories, usedCategories } from '@/lib/categories-db';
import { listClients } from '@/lib/quotes';
import { savedPalettes } from '@/lib/palettes-db';

export const metadata = { title: 'New album' };

export default async function NewAlbumPage() {
  await requireAdminPage();
  const [{ driveMode, siteUrl }, categories, used, palettes, clients, albums] = await Promise.all([settings(), allCategories(), usedCategories(), savedPalettes(), listClients(), listAlbums()]);
  return (
    <Page className="s-page">
      <header className="s-head">
        <Link className="m-icon m-state s-back" href="/studio" transitionTypes={BACK} aria-label="Back to albums">
          <SymArrowBack />
        </Link>
        <h1 className="grow t-headline-l em">New album</h1>
      </header>
      <NewAlbumForm siteUrl={siteUrl} places={[...new Set(albums.map((a) => a.place).filter(Boolean))]} driveMode={driveMode} categories={categories} used={used} palettes={palettes} clients={clients.map(({ name, email }) => ({ name, email }))} />
    </Page>
  );
}
