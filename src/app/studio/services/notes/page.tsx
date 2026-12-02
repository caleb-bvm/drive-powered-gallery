import { requireAdminPage } from '@/lib/admin';
import { listNotes, listServices } from '@/lib/catalog';
import { SalesTabs } from '@/components/studio/SalesTabs';
import { NotesEditor } from '@/components/studio/NotesEditor';

export const metadata = { title: '“Why” notes' };

export default async function NotesPage() {
  await requireAdminPage();
  const [notes, services] = await Promise.all([listNotes(), listServices()]);
  const usage: Record<string, number> = {};
  for (const s of services) for (const id of s.noteIds) usage[id] = (usage[id] ?? 0) + 1;
  return (
    <main className="gut">
      <div className="head">
        <div>
          <h1>“Why” notes</h1>
          <p>Short answers to “why this price?”, written once in both languages. Attach them to services and every quote with those services shows them.</p>
        </div>
      </div>
      <SalesTabs current="/studio/services/notes" />
      <NotesEditor initial={notes} usage={usage} />
    </main>
  );
}
