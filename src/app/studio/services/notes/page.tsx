import { requireAdminPage } from '@/lib/admin';
import { listNotes, listServices } from '@/lib/catalog';
import { Page } from '@/components/m3/Page';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { NotesEditor } from '@/components/studio/NotesEditor';

export const metadata = { title: '“Why” notes' };

export default async function NotesPage() {
  await requireAdminPage();
  const [notes, services] = await Promise.all([listNotes(), listServices()]);
  const usage: Record<string, number> = {};
  for (const s of services) for (const id of s.noteIds) usage[id] = (usage[id] ?? 0) + 1;
  return (
    <Page className="s-page">
      <header className="s-head">
        <div className="grow">
          <h1 className="t-headline-l em">“Why” notes</h1>
          <p className="t-body-l">Short answers to “why this price?”, written once in both languages. Attach them to services and every quote with those services shows them.</p>
        </div>
      </header>
      <SalesTabs current="/studio/services/notes" />
      <NotesEditor initial={notes} usage={usage} />
    </Page>
  );
}
