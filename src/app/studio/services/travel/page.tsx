import { requireAdminPage } from '@/lib/admin';
import { getTravel } from '@/lib/catalog';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { TravelEditor } from '@/components/studio/TravelEditor';

export const metadata = { title: 'Travel' };

export default async function TravelPage() {
  await requireAdminPage();
  const travel = await getTravel();
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Travel</h1>
          <p>One fixed fare for each municipality, from San Pedro Masahuat. Only quotes use it: the site doesn’t show fares.</p>
        </div>
      </div>
      <SalesTabs current="/studio/services/travel" />
      <TravelEditor initial={travel} />
    </main>
  );
}
