import { requireAdminPage } from '@/lib/admin';
import { getCosts, listServices } from '@/lib/catalog';
import { Page } from '@/components/m3/Page';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { CostsEditor } from '@/components/studio/CostsEditor';

export const metadata = { title: 'Cost basis' };

export default async function CostsPage() {
  await requireAdminPage();
  const [costs, services] = await Promise.all([getCosts(), listServices()]);
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Cost basis</h1>
          <p className="t-body-l">The numbers behind every price, set once. Private: clients see hours and what each part is, never the value of your hour.</p>
        </div>
      </header>
      <SalesTabs current="/studio/services/costs" />
      <CostsEditor initial={costs} services={services.filter((s) => s.active && s.kind === 'package')} />
    </Page>
  );
}
