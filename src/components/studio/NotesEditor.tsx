'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeNote, storeNote } from '@/app/studio/sales-actions';
import type { ValueNote } from '@/lib/sales-types';
import { useToast } from './Toast';
import { useUnsavedGuard } from './SaveBar';

type Draft = { id?: string; titleEs: string; titleEn: string; textEs: string; textEn: string };
const EMPTY: Draft = { titleEs: '', titleEn: '', textEs: '', textEn: '' };

function NoteFields({ d, set, idp }: { d: Draft; set: (d: Draft) => void; idp: string }) {
  return (
    <div className="bi">
      <div className="f">
        <label htmlFor={`${idp}-tes`}>
          <b>ES</b> Title
        </label>
        <input id={`${idp}-tes`} maxLength={80} value={d.titleEs} onChange={(e) => set({ ...d, titleEs: e.target.value })} placeholder="Sin costo de traslado." />
      </div>
      <div className="f">
        <label htmlFor={`${idp}-ten`}>
          <b className="en">EN</b> Title
        </label>
        <input id={`${idp}-ten`} maxLength={80} value={d.titleEn} onChange={(e) => set({ ...d, titleEn: e.target.value })} placeholder="Falls back to Spanish" />
      </div>
      <div className="f">
        <label htmlFor={`${idp}-xes`}>
          <b>ES</b> Text
        </label>
        <textarea id={`${idp}-xes`} rows={3} maxLength={500} value={d.textEs} onChange={(e) => set({ ...d, textEs: e.target.value })} />
      </div>
      <div className="f">
        <label htmlFor={`${idp}-xen`}>
          <b className="en">EN</b> Text
        </label>
        <textarea id={`${idp}-xen`} rows={3} maxLength={500} value={d.textEn} onChange={(e) => set({ ...d, textEn: e.target.value })} />
      </div>
    </div>
  );
}

export function NotesEditor({ initial, usage }: { initial: ValueNote[]; usage: Record<string, number> }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [list, setList] = useState(initial);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [error, setError] = useState('');

  const editChanged = !!editing && JSON.stringify(editing) !== JSON.stringify(list.find((n) => n.id === editing.id));
  useUnsavedGuard(editChanged || JSON.stringify(draft) !== JSON.stringify(EMPTY), editing ? () => save() : undefined);

  const add = () =>
    start(async () => {
      setError('');
      const r = await storeNote(draft);
      if (!r.ok) return setError(r.error);
      setList((l) => [...l, r.note]);
      setDraft(EMPTY);
      toast('Note added');
      router.refresh();
    });

  const save = () =>
    editing &&
    start(async () => {
      setError('');
      const r = await storeNote(editing);
      if (!r.ok) return setError(r.error);
      setList((l) => l.map((n) => (n.id === r.note.id ? r.note : n)));
      setEditing(null);
      toast('Saved');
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
    <div className="cats">
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <section className="step">
        <h2>Your notes</h2>
        <p>Short and plain. The title is bold on the quote, the text follows it.</p>
        <ul className="catlist">
          {list.map((n) =>
            editing?.id === n.id ? (
              <li key={n.id} className="editing">
                <NoteFields d={editing} set={setEditing} idp={`e-${n.id}`} />
                <div className="acts">
                  <button className="pill solid" onClick={save} disabled={pending || !editing.titleEs.trim()}>
                    Save
                  </button>
                  <button className="pill quiet" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </li>
            ) : (
              <li key={n.id}>
                <div>
                  <b>{n.titleEs}</b>
                  <span>{n.textEs}</span>
                </div>
                <small>{usage[n.id] ? `${usage[n.id]} service${usage[n.id] === 1 ? '' : 's'}` : 'Not attached yet'}</small>
                <div className="acts">
                  {confirmDel === n.id ? (
                    <>
                      <button className="pill solid" onClick={() => del(n.id)} disabled={pending}>
                        Remove
                      </button>
                      <button className="pill quiet" onClick={() => setConfirmDel(null)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="pill" onClick={() => (setConfirmDel(null), setEditing({ ...n }))}>
                        Edit
                      </button>
                      <button className="pill quiet" onClick={() => setConfirmDel(n.id)}>
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </li>
            ),
          )}
        </ul>
      </section>
      <section className="step">
        <h2>Add a note</h2>
        <p>Quotes already sent keep the notes they had.</p>
        <NoteFields d={draft} set={setDraft} idp="new" />
        <div className="acts">
          <button className="pill solid" onClick={add} disabled={pending || !draft.titleEs.trim()}>
            Add note
          </button>
        </div>
      </section>
      {Toast}
    </div>
  );
}
