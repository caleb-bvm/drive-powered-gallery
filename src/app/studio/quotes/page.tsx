import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin';
import { listQuotes } from '@/lib/quotes';
import { IconPlus } from '@/components/icons';
import { QuotesList } from '@/components/studio/QuotesList';

export const metadata = { title: 'Quotes' };

export default async function QuotesPage() {
  await requireAdminPage();
  const quotes = await listQuotes();
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>Quotes</h1>
        </div>
        <Link className="pill solid only-narrow" href="/studio/quotes/new">
          <IconPlus />
          New quote
        </Link>
      </div>
      {quotes.length ? (
        <QuotesList quotes={quotes} />
      ) : (
        <section className="step">
          <h2>No quotes yet</h2>
          <p>Start one from a package: the lines, hours and “why” notes come from your services.</p>
        </section>
      )}
    </main>
  );
}
