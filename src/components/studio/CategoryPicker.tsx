'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { createCategory } from '@/app/studio/actions';
import { groupCategories, type Category } from '@/lib/categories';
import type { Bi } from '@/lib/content-types';
import { Chips, Find, matches, plain } from './Find';
import { SymAdd, SymCheck, SymKeyboardArrowDown } from '@/components/m3/icons';
import { Both, Dialog, Field, Fields, Wrong } from './form';

type Named = Bi & { id?: string };
const same = (a: Bi, b: Bi) => plain(a.es.trim()) === plain(b.es.trim());
const nameOf = (c: Bi) => c.en.trim() || c.es;

interface Props {
  id: string;
  /** What it has now. Empty: none. */
  value: Named;
  categories: Category[];
  /** The ones already in use here, which come first. */
  used?: Named[];
  /** The choice for what has no category. */
  none: Named & { label: string };
  onPick: (c: Named) => void;
}

/** The category of an album or of a piece. The cell opens the whole list, and one press chooses. */
export function CategoryPicker({ id, value, onPick, ...list }: Props) {
  const [open, setOpen] = useState(false);
  const cell = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => cell.current?.focus());
  };
  const chosen = same(value, list.none) ? null : value;
  return (
    <>
      <Field id={id} label="Category" tag={chosen && nameOf(chosen) !== chosen.es ? chosen.es : undefined}>
        <button ref={cell} type="button" id={id} className="s-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {chosen ? nameOf(chosen) : <i>{list.none.id ? list.none.label : 'Choose one'}</i>}
          <SymKeyboardArrowDown />
        </button>
      </Field>
      {/* outside the window it is opened from, whose rules would reach it */}
      {open && createPortal(<CategoryWindow {...list} value={value} onClose={close} onPick={(c) => (onPick(c), close())} />, document.body)}
    </>
  );
}

function CategoryWindow({ value, categories, used = [], none, onPick, onClose }: Omit<Props, 'id'> & { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState('all');
  const [adding, setAdding] = useState<Bi | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const q = query.trim();

  // with a mouse, typing can start at once; on a phone the keyboard would cover the list
  useEffect(() => {
    if (window.matchMedia('(pointer:fine)').matches) box.current?.querySelector('input')?.focus();
  }, []);

  const groups = useMemo(() => {
    const all = groupCategories(categories);
    const mine = all.filter((g) => g.id === 'custom');
    return [...(used.length ? [{ id: 'used', en: 'In use', items: used }] : []), ...mine, ...all.filter((g) => g.id !== 'custom')] as { id: string; en: string; items: Named[] }[];
  }, [categories, used]);
  const every = useMemo(() => groups.flatMap((g) => g.items).filter((c, i, l) => l.findIndex((x) => same(x, c)) === i), [groups]);

  // what starts with the text goes first, so Enter takes the likely one
  const starts = (c: Bi) => [c.es, c.en].some((n) => plain(n).startsWith(plain(q)));
  const found = q ? every.filter((c) => matches(q, c.es, c.en)).sort((a, b) => Number(starts(b)) - Number(starts(a))) : [];
  const known = every.some((c) => [c.es, c.en].some((n) => plain(n) === plain(q)));

  const cell = (c: Named) => (
    <button key={c.id ?? c.es} type="button" className="ch-cat m-state" aria-pressed={same(c, value)} onClick={() => onPick(c)}>
      <span className="grow">
        {nameOf(c)}
        {nameOf(c) !== c.es && <small>{c.es}</small>}
      </span>
      {same(c, value) && <SymCheck />}
    </button>
  );

  const add = () =>
    adding?.es.trim() &&
    start(async () => {
      setError('');
      const r = await createCategory(adding.es, adding.en);
      if (!r.ok) return setError(r.error);
      onPick(r.category);
    });

  if (adding)
    return (
      <Dialog
        key="new"
        title="New category"
        onClose={onClose}
        foot={
          <>
            <button type="button" className="m-btn text m-state" onClick={() => (setAdding(null), setError(''))}>
              Back to the list
            </button>
            <button type="button" className="m-btn m-state" disabled={pending || !adding.es.trim()} onClick={add}>
              {pending ? 'Adding…' : 'Add and use it'}
            </button>
          </>
        }
      >
        <Fields>
          <Both label="Name" maxLength={40} eg="Autos clásicos" hint="It stays in the list for next time." v={adding} on={setAdding} />
        </Fields>
        <Wrong>{error}</Wrong>
      </Dialog>
    );

  return (
    <Dialog
      key="list"
      title="Category"
      size="wide list"
      onClose={onClose}
      foot={
        <>
          <button type="button" className="m-btn text m-state" onClick={() => onPick(none)}>
            {none.label}
          </button>
          <button type="button" className="m-btn tonal m-state" onClick={() => setAdding({ es: known ? '' : q.slice(0, 40), en: '' })}>
            <SymAdd />
            New category
          </button>
        </>
      }
    >
      <div
        className="s-tools"
        ref={box}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
          e.preventDefault();
          if (found[0]) onPick(found[0]);
        }}
      >
        <Find label="Search in English or Spanish" value={query} onChange={setQuery} />
        {!q && (
          <Chips
            label="Kind of category"
            value={only}
            onChange={(k) => {
              setOnly(k);
              box.current?.parentElement?.scrollTo(0, 0);
            }}
            options={[{ id: 'all', name: 'All', n: every.length }, ...groups.map((g) => ({ id: g.id, name: g.en, n: g.items.length }))]}
          />
        )}
      </div>
      {q ? (
        found.length ? (
          <div className="ch-cats">{found.map(cell)}</div>
        ) : (
          <button type="button" className="m-btn tonal m m-state ch-new" onClick={() => setAdding({ es: q.slice(0, 40), en: '' })}>
            <SymAdd />
            <span>Add “{q}” as a category</span>
          </button>
        )
      ) : (
        groups
          .filter((g) => only === 'all' || only === g.id)
          .map((g) => (
            <section key={g.id} className="ch-group" aria-label={g.en}>
              <h3 className="t-title-s em">{g.en}</h3>
              <div className="ch-cats">{g.items.map(cell)}</div>
            </section>
          ))
      )}
    </Dialog>
  );
}
