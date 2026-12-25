import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin';
import { getCosts, getTravel, listNotes, listServices } from '@/lib/catalog';
import { getQuote, listClients } from '@/lib/quotes';
import { env } from '@/lib/env';
import { mailReady } from '@/lib/mail';
import { addDays, todaySV } from '@/lib/pricing';
import type { Quote } from '@/lib/sales-types';
import { QuoteBuilder } from '@/components/studio/QuoteBuilder';
import { IconLeft } from '@/components/icons';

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
    <main className="gut">
      <Link className="pill sm back" href="/studio/quotes">
        <IconLeft />
        Quotes
      </Link>
      <div className="head">
        <div>
          <h1>{quote.id ? `${quote.number}${quote.version > 1 ? ` · v${quote.version}` : ''}` : 'New quote'}</h1>
          <p>Every line shows the client what it includes and the hours behind it. The value of your hour and the suggested price stay on this side.</p>
        </div>
      </div>
      <QuoteBuilder initial={quote} services={services.filter((s) => s.active)} notes={notes} costs={costs} travel={travel} clients={clients} siteUrl={env.siteUrl} mailReady={mailReady()} />
    </main>
  );
}
