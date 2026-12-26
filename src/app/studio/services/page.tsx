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
            Prices in USD, without IVA. The suggested price, at {formatUsd(costs.hourCents)} an hour, is only for you.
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
