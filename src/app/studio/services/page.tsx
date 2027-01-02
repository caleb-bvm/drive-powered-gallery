import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin';
import { getCosts, listServices } from '@/lib/catalog';
import { formatUsd } from '@/lib/pricing';
import { SymAdd } from '@/components/m3/icons';
import { FORWARD, Page } from '@/components/m3/Page';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { ServicesList } from '@/components/studio/ServicesList';

export const metadata = { title: 'Services' };

export default async function ServicesPage() {
  await requireAdminPage();
  const [services, costs] = await Promise.all([listServices(), getCosts()]);
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">Services</h1>
          <p className="t-body-l">
            Prices in USD, without IVA. The suggested price, at {formatUsd(costs.hourCents)} an hour, is only for you.
          </p>
        </div>
        <Link className="m-btn m-state" href="/studio/services/new" transitionTypes={FORWARD}>
          <SymAdd />
          New service
        </Link>
      </header>
      <SalesTabs current="/studio/services" />
      <ServicesList services={services} costs={costs} />
    </Page>
  );
}
