'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeNote, storeNote } from '@/app/studio/sales-actions';
import type { ValueNote } from '@/lib/sales-types';
import { SymAdd, SymDelete, SymEdit } from '@/components/m3/icons';
import { useSnack } from '@/components/m3/Snack';
import { useAsk } from './Ask';
import { Both, Card, Dialog, Fields, Wrong } from './form';
import { useFlow } from './motion';
import { tried } from './tried';

type Draft = { id?: string; titleEs: string; titleEn: string; textEs: string; textEn: string };
const EMPTY: Draft = { titleEs: '', titleEn: '', textEs: '', textEn: '' };

export function NotesEditor({ initial, usage }: { initial: ValueNote[]; usage: Record<string, number> }) {
  const router = useRouter();
  const toast = useSnack();
  const ask = useAsk();
  const [pending, start] = useTransition();
  const [list, setList] = useState(initial);
  /** The note in the window: a new one has no id. */
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const box = useRef<HTMLUListElement>(null);
  useFlow(box, list.map((n) => n.id).join());
  const was = editing && (list.find((n) => n.id === editing.id) ?? EMPTY);
  const changed = !!editing && !!was && (['titleEs', 'titleEn', 'textEs', 'textEn'] as const).some((k) => editing[k] !== was[k]);
  const edit = (d: Draft) => (setError(''), setEditing({ ...d }));

  const save = () =>
    editing?.titleEs.trim() &&
    start(async () => {
      setError('');
      const r = await tried(storeNote(editing));
      if (!r.ok) return setError(r.error);
      setList((l) => (editing.id ? l.map((n) => (n.id === r.note.id ? r.note : n)) : [...l, r.note]));
      setEditing(null);
      toast(editing.id ? 'Saved' : 'Note added');
      router.refresh();
    });

  const del = async (n: ValueNote) => {
    if (!(await ask({ title: 'Remove this note?', text: usage[n.id] ? 'It leaves the services that have it, and new quotes.' : 'No service has it.', yes: 'Remove it', bad: true }))) return;
    start(async () => {
      const r = await tried(removeNote(n.id));
      if (!r.ok) return setError(r.error);
      setList((l) => l.filter((x) => x.id !== n.id));
      toast('Note removed');
      router.refresh();
    });
  };

  return (
    <>
      <Card
        title="Your notes"
        hint="Short and plain. The title is bold on the quote and the text follows it. Quotes already sent keep the notes they had."
        aside={
          <button type="button" className="m-btn m-state" onClick={() => edit(EMPTY)}>
            <SymAdd />
            New note
          </button>
        }
      >
        {!editing && <Wrong>{error}</Wrong>}
        {list.length ? (
          <ul ref={box} className="sa-notes">
            {list.map((n) => (
              <li key={n.id}>
                <div className="grow">
                  <h3 className="t-title-m em">{n.titleEs}</h3>
                  <p className="t-body-m">{n.textEs}</p>
                  <p className="t-body-s muted">{usage[n.id] ? `On ${usage[n.id]} service${usage[n.id] === 1 ? '' : 's'}` : 'Not attached yet'}</p>
                </div>
                <button type="button" className="m-icon m-state" aria-label={`Edit “${n.titleEs}”`} onClick={() => edit(n)}>
                  <SymEdit />
                </button>
                <button type="button" className="m-icon m-state" aria-label={`Remove “${n.titleEs}”`} disabled={pending} onClick={() => del(n)}>
                  <SymDelete />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-body-m muted">None yet.</p>
        )}
      </Card>
      {editing && (
        <Dialog
          title={editing.id ? 'Edit note' : 'New note'}
          dirty={changed}
          onSave={save}
          onClose={() => setEditing(null)}
          foot={
            <>
              <span className="t-body-m muted">{changed ? 'Unsaved' : ''}</span>
              <button type="button" className="m-btn m-state" onClick={save} disabled={pending || !changed || !editing.titleEs.trim()}>
                {pending ? 'Saving…' : editing.id ? 'Save' : 'Add note'}
              </button>
            </>
          }
        >
          <Fields>
            <Both label="Title" maxLength={80} eg="Sin costo de traslado." v={{ es: editing.titleEs, en: editing.titleEn }} on={(v) => setEditing({ ...editing, titleEs: v.es, titleEn: v.en })} />
            <Both label="Text" area maxLength={500} eg="El precio ya incluye llegar hasta tu evento." v={{ es: editing.textEs, en: editing.textEn }} on={(v) => setEditing({ ...editing, textEs: v.es, textEn: v.en })} />
          </Fields>
          <Wrong>{error}</Wrong>
        </Dialog>
      )}
    </>
  );
}
