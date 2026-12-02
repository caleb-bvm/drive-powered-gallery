import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin';
import { getCosts, listServices } from '@/lib/catalog';
import { formatUsd } from '@/lib/pricing';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { ServicesList } from '@/components/studio/ServicesList';

export const metadata = { title: 'Services' };

export default async function ServicesPage() {
  await requireAdminPage();
  const [services, costs] = await Promise.all([listServices(), getCosts()]);
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Services</h1>
          <p>
            Everything you sell, with what it includes and the work behind it. Prices are in USD, without IVA. Hours of work and the suggested price
            ({formatUsd(costs.hourCents)} an hour) stay here; clients only see hours and what each part includes.
          </p>
        </div>
        <Link className="pill solid" href="/studio/services/new">
          New service
        </Link>
      </div>
      <SalesTabs current="/studio/services" />
      <ServicesList services={services} costs={costs} />
    </main>
  );
}
