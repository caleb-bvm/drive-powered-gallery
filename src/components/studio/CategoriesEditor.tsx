'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCategory, removeCategory, updateCategory } from '@/app/studio/actions';
import { groupCategories, type Category } from '@/lib/categories';
import { Both, Card, Confirm, Dialog, Fields, Wrong } from './form';
import { useToast } from './Toast';

const used = (n: number) => (n ? `${n} album${n === 1 ? '' : 's'}` : 'Not used yet');

export function CategoriesEditor({ builtin, initial, usage }: { builtin: Category[]; initial: Category[]; usage: Record<string, number> }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [list, setList] = useState(initial);
  const [error, setError] = useState('');
  /** The category in the window: a new one has no id. */
  const [editing, setEditing] = useState<{ id: string; es: string; en: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const was = editing && (list.find((x) => x.id === editing.id) ?? { es: '', en: '' });
  const changed = !!editing && !!was && (was.es !== editing.es || was.en !== editing.en);
  const edit = (c: { id: string; es: string; en: string }) => (setConfirmDel(null), setError(''), setEditing({ id: c.id, es: c.es, en: c.en }));

  const save = () =>
    editing?.es.trim() &&
    start(async () => {
      setError('');
      const { id, es, en } = editing;
      if (id) {
        const r = await updateCategory(id, es, en);
        if (!r.ok) return setError(r.error);
        setList((l) => l.map((x) => (x.id === id ? { ...x, es: es.trim(), en: en.trim() } : x)));
        toast('Saved');
      } else {
        const r = await createCategory(es, en);
        if (!r.ok) return setError(r.error);
        setList((l) => [...l, r.category]);
        toast(`Added "${r.category.es}"`);
      }
      setEditing(null);
      router.refresh();
    });

  const del = (id: string) =>
    start(async () => {
      setError('');
      const r = await removeCategory(id);
      setConfirmDel(null);
      if (!r.ok) return setError(r.error);
      setList((l) => l.filter((x) => x.id !== id));
      toast('Category removed');
      router.refresh();
    });

  return (
    <div className="cards">
      <Card
        title="My categories"
        hint={list.length ? 'One in use by an album can be renamed, but not removed.' : 'None yet. New ones show up here and in the list of every album.'}
        aside={
          <button type="button" className="pill solid" onClick={() => edit({ id: '', es: '', en: '' })}>
            New category
          </button>
        }
      >
        {!editing && <Wrong>{error}</Wrong>}
        {list.length > 0 && (
          <ul className="catlist">
            {list.map((c) => (
              <li key={c.id}>
                <div>
                  <b>{c.es}</b>
                  <span>{c.en || 'No English name'}</span>
                </div>
                <small>{used(usage[c.id] ?? 0)}</small>
                <div className="acts">
                  <button type="button" className="copy" onClick={() => edit(c)}>
                    Rename
                  </button>
                  <button type="button" className="copy quiet" onClick={() => setConfirmDel(c.id)} disabled={!!usage[c.id]} title={usage[c.id] ? 'In use by an album' : undefined}>
                    Remove
                  </button>
                </div>
                {confirmDel === c.id && (
                  <Confirm yes="Remove it" pending={pending} onYes={() => del(c.id)} onNo={() => setConfirmDel(null)}>
                    <p>It leaves the list of categories.</p>
                  </Confirm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Built in" hint={`${builtin.length} categories that come with the site. A number says how many albums use one.`}>
        {groupCategories(builtin).map((g) => (
          <div key={g.id} className="chaps">
            <span className="lbl">{g.en}</span>
            {g.items.map((c) => (
              <span key={c.id} title={c.en === c.es ? c.es : `${c.es} / ${c.en}`}>
                {c.es}
                {usage[c.id] ? <em>{usage[c.id]}</em> : null}
              </span>
            ))}
          </div>
        ))}
      </Card>

      {editing && (
        <Dialog
          title={editing.id ? 'Rename category' : 'New category'}
          dirty={changed}
          onSave={save}
          onClose={() => setEditing(null)}
          foot={
            <>
              <span className="small">{changed ? 'Unsaved' : ''}</span>
              <button type="button" className="pill solid" onClick={save} disabled={pending || !changed || !editing.es.trim()}>
                {pending ? 'Saving…' : editing.id ? 'Save' : 'Add category'}
              </button>
            </>
          }
        >
          <Fields>
            <Both label="Name" maxLength={40} eg="Autos clásicos" v={editing} on={(v) => setEditing({ ...editing, ...v })} />
          </Fields>
          <Wrong>{error}</Wrong>
        </Dialog>
      )}
      {Toast}
    </div>
  );
}
