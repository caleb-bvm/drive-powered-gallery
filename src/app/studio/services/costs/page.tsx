import { requireAdminPage } from '@/lib/admin';
import { getCosts, listServices } from '@/lib/catalog';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { CostsEditor } from '@/components/studio/CostsEditor';

export const metadata = { title: 'Cost basis' };

export default async function CostsPage() {
  await requireAdminPage();
  const [costs, services] = await Promise.all([getCosts(), listServices()]);
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Cost basis</h1>
          <p>The numbers behind every price, set once. Private: clients see hours and what each part is, never the value of your hour.</p>
        </div>
      </div>
      <SalesTabs current="/studio/services/costs" />
      <CostsEditor initial={costs} services={services.filter((s) => s.active && s.kind === 'package')} />
    </main>
  );
}
