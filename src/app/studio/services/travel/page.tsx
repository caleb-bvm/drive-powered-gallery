import { requireAdminPage } from '@/lib/admin';
import { getTravel } from '@/lib/catalog';
import { Page } from '@/components/m3/Page';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { TravelEditor } from '@/components/studio/TravelEditor';

export const metadata = { title: 'Travel' };

export default async function TravelPage() {
  await requireAdminPage();
  const travel = await getTravel();
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Travel</h1>
          <p className="t-body-l">One fixed fare for each municipality, from San Pedro Masahuat. Only quotes use it: the site doesn’t show fares.</p>
        </div>
      </header>
      <SalesTabs current="/studio/services/travel" />
      <TravelEditor initial={travel} />
    </Page>
  );
}
