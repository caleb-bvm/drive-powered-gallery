'use client';

import { SymDelete } from '@/components/m3/icons';
import { useAsk } from './Ask';

/** The last thing of an editor: deleting what is in it, after asking over the page. */
export function DeleteRow({ label, hint, pending, onDelete }: { label: string; hint: string; pending: boolean; onDelete: () => void }) {
  const ask = useAsk();
  const press = async () => (await ask({ title: `${label}?`, text: `${hint} This can’t be undone.`, yes: 'Delete it', bad: true })) && onDelete();
  return (
    <div className="sa-del">
      <p className="t-body-m muted">{hint}</p>
      <button type="button" className="m-btn text m-state" disabled={pending} onClick={press}>
        <SymDelete />
        {label}
      </button>
    </div>
  );
}
