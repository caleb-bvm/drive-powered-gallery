'use client';

import { useState, type ReactNode } from 'react';
import { SymDelete } from '@/components/m3/icons';
import { Confirm } from './form';

/** The last thing of an editor: deleting what is in it, after asking in place. */
export function DeleteRow({ label, hint, pending, onDelete }: { label: string; hint: ReactNode; pending: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return asking ? (
    <Confirm yes="Delete it" pending={pending} onYes={onDelete} onNo={() => setAsking(false)}>
      <p className="t-body-l em">{hint} This can’t be undone.</p>
    </Confirm>
  ) : (
    <div className="sa-del">
      <p className="t-body-m muted">{hint}</p>
      <button type="button" className="m-btn text m-state" onClick={() => setAsking(true)}>
        <SymDelete />
        {label}
      </button>
    </div>
  );
}
