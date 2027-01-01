import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin';
import { getCosts, getTravel, listNotes, listServices } from '@/lib/catalog';
import { getQuote, listClients } from '@/lib/quotes';
import { siteUrl } from '@/lib/settings';
import { addDays, todaySV } from '@/lib/pricing';
import type { Quote } from '@/lib/sales-types';
import { SymArrowBack } from '@/components/m3/icons';
import { BACK, Page } from '@/components/m3/Page';
import { QuoteBuilder } from '@/components/studio/QuoteBuilder';

export const metadata = { title: 'Quote' };

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const [costs, services, notes, clients, travel] = await Promise.all([getCosts(), listServices(), listNotes(), listClients(), getTravel()]);
  let quote: Quote | null;
  if (id === 'new') {
    const now = new Date().toISOString();
    quote = {
      id: '',
      number: '',
      token: '',
      client: null,
      lang: 'es',
      status: 'draft',
      version: 1,
      title: '',
      eventDate: null,
      place: '',
      message: '',
      validUntil: addDays(todaySV(), costs.validityDays),
      depositPercent: costs.depositPercent,
      totalCents: 0,
      sentAt: null,
      openedAt: null,
      openCount: 0,
      acceptedAt: null,
      createdAt: now,
      updatedAt: now,
      lines: [],
    };
  } else {
    quote = await getQuote(id);
    if (!quote) notFound();
  }
  return (
    <Page className="s-page">
      <header className="s-head">
        <Link className="m-icon tonal m-state s-back" href="/studio/quotes" transitionTypes={BACK} aria-label="Quotes">
          <SymArrowBack />
        </Link>
        <div className="grow">
          <h1 className="t-headline-l em">{quote.id ? `${quote.number}${quote.version > 1 ? ` · v${quote.version}` : ''}` : 'New quote'}</h1>
          {quote.id && <p className="t-body-l">{[quote.client?.name, quote.title].filter(Boolean).join('. ')}</p>}
        </div>
      </header>
      <QuoteBuilder initial={quote} services={services.filter((s) => s.active)} notes={notes} costs={costs} travel={travel} clients={clients} siteUrl={await siteUrl()} />
    </Page>
  );
}
