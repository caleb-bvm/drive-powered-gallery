import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin';
import { getCosts, getService, listNotes } from '@/lib/catalog';
import { GROUP_IDS } from '@/lib/catalog-seed';
import { EMPTY_WORK } from '@/lib/pricing';
import type { Service } from '@/lib/sales-types';
import { SymArrowBack } from '@/components/m3/icons';
import { BACK, Page } from '@/components/m3/Page';
import { ServiceEditor } from '@/components/studio/ServiceEditor';

export const metadata = { title: 'Service' };

export default async function ServicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ group?: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const { group } = await searchParams;
  const [costs, notes] = await Promise.all([getCosts(), listNotes()]);
  let service: Service | null;
  if (id === 'new') {
    service = {
      id: '',
      group: group && GROUP_IDS.has(group) ? group : 'eventos',
      kind: group === 'extras' ? 'addon' : group === 'impresiones' ? 'print' : 'package',
      nameEs: '',
      nameEn: '',
      descEs: '',
      descEn: '',
      includesEs: '',
      includesEn: '',
      priceCents: 0,
      priceMode: 'fixed',
      unit: 'flat',
      work: EMPTY_WORK,
      noteIds: [],
      popular: false,
      isPublic: true,
      active: true,
      sort: 0,
    };
  } else {
    service = await getService(id);
    if (!service) notFound();
  }
  return (
    <Page className="s-page">
      <header className="s-head">
        <Link className="m-icon tonal m-state s-back" href="/studio/services" transitionTypes={BACK} aria-label="Services">
          <SymArrowBack />
        </Link>
        <div className="grow">
          <h1 className="t-headline-l em">{service.id ? service.nameEs : 'New service'}</h1>
        </div>
      </header>
      <ServiceEditor initial={service} notes={notes} costs={costs} />
    </Page>
  );
}
