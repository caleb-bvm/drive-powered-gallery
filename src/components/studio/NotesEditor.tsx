'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeNote, storeNote } from '@/app/studio/sales-actions';
import type { ValueNote } from '@/lib/sales-types';
import { Both, Card, Confirm, Dialog, Fields, Wrong } from './form';
import { useToast } from './Toast';

type Draft = { id?: string; titleEs: string; titleEn: string; textEs: string; textEn: string };
const EMPTY: Draft = { titleEs: '', titleEn: '', textEs: '', textEn: '' };

export function NotesEditor({ initial, usage }: { initial: ValueNote[]; usage: Record<string, number> }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [list, setList] = useState(initial);
  /** The note in the window: a new one has no id. */
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [error, setError] = useState('');
  const was = editing && (list.find((n) => n.id === editing.id) ?? EMPTY);
  const changed = !!editing && !!was && (['titleEs', 'titleEn', 'textEs', 'textEn'] as const).some((k) => editing[k] !== was[k]);
  const edit = (d: Draft) => (setConfirmDel(null), setError(''), setEditing({ ...d }));

  const save = () =>
    editing?.titleEs.trim() &&
    start(async () => {
      setError('');
      const r = await storeNote(editing);
      if (!r.ok) return setError(r.error);
      setList((l) => (editing.id ? l.map((n) => (n.id === r.note.id ? r.note : n)) : [...l, r.note]));
      setEditing(null);
      toast(editing.id ? 'Saved' : 'Note added');
      router.refresh();
    });

  const del = (id: string) =>
    start(async () => {
      const r = await removeNote(id);
      setConfirmDel(null);
      if (!r.ok) return setError(r.error);
      setList((l) => l.filter((n) => n.id !== id));
      toast('Note removed');
      router.refresh();
    });

  return (
    <div className="cards">
      <Card
        title="Your notes"
        hint="Short and plain. The title is bold on the quote and the text follows it. Quotes already sent keep the notes they had."
        aside={
          <button type="button" className="pill solid" onClick={() => edit(EMPTY)}>
            New note
          </button>
        }
      >
        {!editing && <Wrong>{error}</Wrong>}
        {list.length ? (
          <ul className="catlist">
            {list.map((n) => (
              <li key={n.id}>
                <div>
                  <b>{n.titleEs}</b>
                  <span>{n.textEs}</span>
                </div>
                <small>{usage[n.id] ? `${usage[n.id]} service${usage[n.id] === 1 ? '' : 's'}` : 'Not attached yet'}</small>
                <div className="acts">
                  <button type="button" className="copy" onClick={() => edit(n)}>
                    Edit
                  </button>
                  <button type="button" className="copy quiet" onClick={() => setConfirmDel(n.id)}>
                    Remove
                  </button>
                </div>
                {confirmDel === n.id && (
                  <Confirm yes="Remove it" pending={pending} onYes={() => del(n.id)} onNo={() => setConfirmDel(null)}>
                    <p>{usage[n.id] ? 'It leaves the services that have it, and new quotes.' : 'No service has it.'}</p>
                  </Confirm>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small">None yet.</p>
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
              <span className="small">{changed ? 'Unsaved' : ''}</span>
              <button type="button" className="pill solid" onClick={save} disabled={pending || !changed || !editing.titleEs.trim()}>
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
      {Toast}
    </div>
  );
}
