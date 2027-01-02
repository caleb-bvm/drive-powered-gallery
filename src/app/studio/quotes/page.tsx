import { requireAdminPage } from '@/lib/admin';
import { listQuotes } from '@/lib/quotes';
import { Page } from '@/components/m3/Page';
import { QuotesList } from '@/components/studio/QuotesList';

export const metadata = { title: 'Quotes' };

export default async function QuotesPage() {
  await requireAdminPage();
  return (
    <Page className="s-page">
      <QuotesList quotes={await listQuotes()} />
    </Page>
  );
}
