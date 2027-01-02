'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCategory, removeCategory, updateCategory } from '@/app/studio/actions';
import { groupCategories, type Category } from '@/lib/categories';
import { Find, matches } from './Find';
import { Both, Card, Confirm, Dialog, Fields, Wrong } from './form';
import { Fold, useFlow } from './motion';
import { tried } from './tried';
import { SymAdd, SymDelete, SymEdit } from '@/components/m3/icons';
import { useSnack } from '@/components/m3/Snack';
import { Tip } from '@/components/m3/Tip';

const used = (n: number) => (n ? `${n} album${n === 1 ? '' : 's'}` : 'Not used yet');

export function CategoriesEditor({ builtin, initial, usage }: { builtin: Category[]; initial: Category[]; usage: Record<string, number> }) {
  const router = useRouter();
  const toast = useSnack();
  const [pending, start] = useTransition();
  const [list, setList] = useState(initial);
  const [error, setError] = useState('');
  /** The category in the window: a new one has no id. */
  const [editing, setEditing] = useState<{ id: string; es: string; en: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const groups = groupCategories(builtin.filter((c) => matches(q, c.es, c.en)));

  const box = useRef<HTMLUListElement>(null);
  useFlow(box, list.map((c) => c.id).join());
  const was = editing && (list.find((x) => x.id === editing.id) ?? { es: '', en: '' });
  const changed = !!editing && !!was && (was.es !== editing.es || was.en !== editing.en);
  const edit = (c: { id: string; es: string; en: string }) => (setConfirmDel(null), setError(''), setEditing({ id: c.id, es: c.es, en: c.en }));

  const save = () =>
    editing?.es.trim() &&
    start(async () => {
      setError('');
      const { id, es, en } = editing;
      if (id) {
        const r = await tried(updateCategory(id, es, en));
        if (!r.ok) return setError(r.error);
        setList((l) => l.map((x) => (x.id === id ? { ...x, es: es.trim(), en: en.trim() } : x)));
        toast('Saved');
      } else {
        const r = await tried(createCategory(es, en));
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
      const r = await tried(removeCategory(id));
      setConfirmDel(null);
      if (!r.ok) return setError(r.error);
      setList((l) => l.filter((x) => x.id !== id));
      toast('Category removed');
      router.refresh();
    });

  return (
    <div className="s-stack">
      <Card
        title="My categories"
        hint={list.length ? 'One in use by an album can be renamed, but not removed.' : 'None yet. New ones show up here and in the list of every album.'}
        aside={
          <button type="button" className="m-btn m-state" onClick={() => edit({ id: '', es: '', en: '' })}>
            <SymAdd />
            New category
          </button>
        }
      >
        {!editing && <Wrong>{error}</Wrong>}
        {list.length > 0 && (
          <ul ref={box} className="of-cats">
            {list.map((c) => (
              <li key={c.id}>
                <div className="m-item">
                  <div className="grow">
                    <b>{c.es}</b>
                    <small>
                      {c.en || 'No English name'}. {used(usage[c.id] ?? 0)}
                    </small>
                  </div>
                  <button type="button" className="m-icon m-state" aria-label={`Rename ${c.es}`} data-tip="" onClick={() => edit(c)}>
                    <SymEdit />
                    <Tip>Rename</Tip>
                  </button>
                  <button type="button" className="m-icon m-state" aria-label={`Remove ${c.es}`} data-tip="" disabled={!!usage[c.id]} onClick={() => setConfirmDel(c.id)}>
                    <SymDelete />
                    <Tip>{usage[c.id] ? 'In use by an album' : 'Remove'}</Tip>
                  </button>
                </div>
                <Fold open={confirmDel === c.id}>
                  <Confirm bad yes="Remove it" pending={pending} onYes={() => del(c.id)} onNo={() => setConfirmDel(null)}>
                    <p>It leaves the list of categories.</p>
                  </Confirm>
                </Fold>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Built in" hint={`${builtin.length} categories that come with the site. A number says how many albums use one.`}>
        <Find label="Search in English or Spanish" value={q} onChange={setQ} />
        {groups.length ? (
          <div className="of-kinds">
            {groups.map((g) => (
              <section key={g.id} aria-label={g.en}>
                <h3 className="t-title-s em">{g.en}</h3>
                <ul>
                  {g.items.map((c) => (
                    <li key={c.id} title={c.en === c.es ? c.es : `${c.es} / ${c.en}`}>
                      {c.es}
                      {/* why it was found, when what was typed is its English name */}
                      {q.trim() && c.en !== c.es && <small>{c.en}</small>}
                      {usage[c.id] ? <em>{usage[c.id]}</em> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="s-acts">
            <button type="button" className="m-btn tonal m-state of-long" onClick={() => edit({ id: '', es: q.trim().slice(0, 40), en: '' })}>
              <SymAdd />
              Add “{q.trim()}” as a category
            </button>
          </div>
        )}
      </Card>

      {editing && (
        <Dialog
          title={editing.id ? 'Rename category' : 'New category'}
          dirty={changed}
          onSave={save}
          onClose={() => setEditing(null)}
          foot={
            <>
              <Wrong>{error}</Wrong>
              <button type="button" className="m-btn m-state" onClick={save} disabled={pending || !changed || !editing.es.trim()}>
                {pending ? 'Saving…' : editing.id ? 'Save' : 'Add category'}
              </button>
            </>
          }
        >
          <Fields>
            <Both label="Name" maxLength={40} eg="Autos clásicos" v={editing} on={(v) => setEditing({ ...editing, ...v })} />
          </Fields>
        </Dialog>
      )}
    </div>
  );
}
