'use client';

/*
 * One of a list, and a field that suggests. Both open the same list beside their
 * cell, over everything; on a touch screen the one to choose from is a sheet that
 * comes from below. The keyboard stays in one place and the option in use is said
 * with aria-activedescendant, like a native list does.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SymCheck, SymClose, SymKeyboardArrowDown, SymSearch } from '@/components/m3/icons';
import { Sheet } from '@/components/m3/Sheet';
import { matches, plain } from './Find';
import { Field, Text } from './form';

export interface PickOption {
  id: string;
  name: string;
  /** Under the name: the same in English, whose email it is. */
  note?: string;
  /** At the end of its row: a price. */
  end?: string;
}
export interface PickGroup {
  /** Without a name its options go first and across, like "none of them". */
  name?: string;
  options: PickOption[];
}

/** With more than these a list can be searched. */
const LONG = 20;
/** How long the list takes to leave (.pk.out in pick.css). */
const OUT_MS = 120;
const GAP = 6;
const MARGIN = 12;
/** What a column of options asks for, with the room beside it. */
const COLUMN = 248;

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/* ---- what opens beside a cell ------------------------------------------------ */

/** Under its cell, or over it where there is more room, and as wide as it at least. It follows the cell when the page moves. */
function Float({ cell, open, columns = 1, onLeave, children }: { cell: HTMLElement; open: boolean; columns?: number; onLeave: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  useEffect(() => {
    if (open || !there) return;
    const t = setTimeout(() => setThere(false), OUT_MS);
    return () => clearTimeout(t);
  }, [open, there]);
  const leave = useRef(onLeave);
  useEffect(() => void (leave.current = onLeave));

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !open) return;
    if (!el.matches(':popover-open')) el.showPopover();
    /** Chosen once, so it doesn't change sides while the list is filtered. */
    let over: boolean | undefined;
    const place = () => {
      const c = cell.getBoundingClientRect();
      const seen = window.visualViewport;
      const top = seen?.offsetTop ?? 0;
      const bottom = top + (seen?.height ?? window.innerHeight);
      if (c.bottom < top || c.top > bottom) return leave.current();
      const wide = document.documentElement.clientWidth - 2 * MARGIN;
      const width = Math.min(wide, Math.max(c.width, columns * COLUMN));
      el.style.width = `${width}px`;
      el.style.left = `${clamp(c.left, MARGIN, MARGIN + wide - width)}px`;
      const under = bottom - c.bottom - GAP - MARGIN;
      const above = c.top - top - GAP - MARGIN;
      if (over === undefined) {
        el.style.maxHeight = 'none';
        over = under < Math.min(el.offsetHeight, 420) && above > under;
        el.dataset.over = String(over);
      }
      el.style.maxHeight = `${Math.max(120, over ? above : under)}px`;
      el.style.top = over ? 'auto' : `${c.bottom + GAP}px`;
      el.style.bottom = over ? `${window.innerHeight - c.top + GAP}px` : 'auto';
    };
    place();
    const moved = (e: Event) => el.contains(e.target as Node) || place();
    const out = (e: PointerEvent) => !el.contains(e.target as Node) && !cell.contains(e.target as Node) && leave.current();
    // a press inside a frame isn't heard here, but it takes the keyboard with it
    const into = () => document.activeElement?.tagName === 'IFRAME' && leave.current();
    const size = new ResizeObserver(place);
    size.observe(cell);
    window.addEventListener('scroll', moved, { capture: true, passive: true });
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    document.addEventListener('pointerdown', out);
    window.addEventListener('blur', into);
    return () => {
      size.disconnect();
      window.removeEventListener('scroll', moved, { capture: true });
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', out);
      window.removeEventListener('blur', into);
    };
  }, [open, cell, columns]);

  if (!there) return null;
  // inside the window its cell is in, which is over the rest of the page
  return createPortal(
    <div ref={box} popover="manual" className={open ? 'pk' : 'pk out'} inert={!open}>
      {children}
    </div>,
    cell.closest('dialog') ?? document.body,
  );
}

/* ---- the options ------------------------------------------------------------- */

/** Where the keyboard goes from one option, by where they are on the screen: to the next one, or to the column beside it. */
function beside(list: HTMLElement, from: Element, way: 1 | -1): number {
  const a = from.getBoundingClientRect();
  const all = [...list.querySelectorAll('[role="option"]')].map((x, i) => ({ i, r: x.getBoundingClientRect() }));
  const side = all.filter(({ r }) => (way > 0 ? r.left >= a.right : r.right <= a.left));
  if (!side.length) return -1;
  const near = way > 0 ? Math.min(...side.map(({ r }) => r.left)) : Math.max(...side.map(({ r }) => r.left));
  return side.filter(({ r }) => Math.abs(r.left - near) < 2).sort((x, y) => Math.abs(x.r.top - a.top) - Math.abs(y.r.top - a.top))[0].i;
}

/** The list, with the option in use always in sight. Its place on the screen is up to what holds it. */
function Options({ id, label, groups, value, at, onAt, onPick, columns = 1, focus }: { id: string; label: string; groups: PickGroup[]; value?: string; /** the option in use, by its place in the list */ at: number; onAt: (n: number) => void; onPick: (o: PickOption) => void; columns?: number; /** keeps the keyboard here */ focus?: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  /** Moved with the mouse, the list stays where it is. */
  const still = useRef(false);

  useLayoutEffect(() => {
    const el = list.current;
    const on = el?.querySelector<HTMLElement>('[data-at]');
    if (!el || !on || still.current) return void (still.current = false);
    const show = () => {
      const box = el.getBoundingClientRect();
      const o = on.getBoundingClientRect();
      if (first.current) el.scrollTop += o.top - box.top - (el.clientHeight - o.height) / 2;
      else if (o.top < box.top + 48) el.scrollTop -= box.top + 48 - o.top;
      else if (o.bottom > box.bottom - 8) el.scrollTop += o.bottom - box.bottom + 8;
      first.current = false;
    };
    if (el.clientHeight) return show();
    // what holds it opens after this: it has no size until then
    const size = new ResizeObserver(() => el.clientHeight && (size.disconnect(), show()));
    size.observe(el);
    return () => size.disconnect();
  }, [at, groups]);

  let n = -1;
  return (
    <div
      ref={(el) => {
        list.current = el;
        // a window takes the keyboard to what has this, and not to the search, which would bring the one of the phone
        if (focus) el?.setAttribute('autofocus', '');
      }}
      id={id}
      role="listbox"
      aria-label={label}
      tabIndex={-1}
      aria-activedescendant={focus && at >= 0 ? `${id}-${at}` : undefined}
      className="pk-list"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div role="presentation" style={{ columns }}>
        {groups.map((g, i) => (
          <div key={g.name ?? i} role={g.name ? 'group' : 'presentation'} aria-label={g.name} className={g.name ? 'pk-group' : 'pk-group loose'}>
            {g.name && (
              <p className="pk-name" aria-hidden="true">
                {g.name}
              </p>
            )}
            {g.options.map((o) => {
              const k = ++n;
              return (
                <div
                  key={o.id}
                  id={`${id}-${k}`}
                  role="option"
                  aria-selected={o.id === value}
                  data-at={k === at || undefined}
                  className="pk-opt m-state"
                  onPointerMove={(e) => e.pointerType === 'mouse' && k !== at && ((still.current = true), onAt(k))}
                  onClick={() => onPick(o)}
                >
                  <span>
                    {o.name}{' '}
                    {o.note && <small>{o.note}</small>}
                  </span>
                  {o.id === value && <SymCheck />}
                  {o.end && <b>{o.end}</b>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** What was chosen stays first in sight; the keys, the same as in any list. */
function Chooser({ id, label, groups, value, onPick, onClose, columns, touch }: { id: string; label: string; groups: PickGroup[]; value: string; onPick: (o: PickOption) => void; onClose: () => void; columns: number; touch?: boolean }) {
  const all = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const long = all.length > LONG;
  const [query, setQuery] = useState('');
  const q = query.trim();
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      all.findIndex((o) => o.id === value),
    ),
  );
  const box = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const found = useMemo(() => (q ? groups.map((g) => ({ ...g, options: g.options.filter((o) => matches(q, o.name, o.note, g.name)) })).filter((g) => g.options.length) : groups), [q, groups]);
  const flat = q ? found.flatMap((g) => g.options) : all;

  // with a mouse, typing can start at once; on a phone the keyboard would cover the list
  useEffect(() => {
    if (!touch) box.current?.querySelector<HTMLElement>(long ? 'input' : '[role="listbox"]')?.focus({ preventScroll: true });
  }, [touch, long]);

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key;
    const list = box.current!.querySelector<HTMLElement>('[role="listbox"]')!;
    const go = (n: number) => (e.preventDefault(), flat.length && setAt(clamp(n, 0, flat.length - 1)));
    if (e.nativeEvent.isComposing) return;
    if (k === 'ArrowDown') return go(at + 1);
    if (k === 'ArrowUp') return go(at - 1);
    if (k === 'PageDown') return go(at + 8);
    if (k === 'PageUp') return go(at - 8);
    if (!q && k === 'Home') return go(0);
    if (!q && k === 'End') return go(flat.length - 1);
    if (!query && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      const on = list.querySelector('[data-at]');
      const n = on ? beside(list, on, k === 'ArrowRight' ? 1 : -1) : -1;
      return n >= 0 ? go(n) : undefined;
    }
    const typing = e.target instanceof HTMLInputElement;
    if (k === 'Enter' || (k === ' ' && !typing && !typed.current.text)) {
      if ((e.target as Element).closest('button')) return;
      e.preventDefault();
      if (flat[at]) onPick(flat[at]);
      return;
    }
    if (k === 'Escape') {
      // the sheet closes by itself
      if (touch && !query) return;
      e.preventDefault();
      e.stopPropagation();
      if (query) return setQuery(''), setAt(0);
      return onClose();
    }
    if (k === 'Tab' && !touch) return onClose();
    // the first letters of a name go to it
    if (typing || k.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const now = performance.now();
    const text = (now - typed.current.at < 700 ? typed.current.text : '') + plain(k);
    typed.current = { text, at: now };
    // the same letter again goes to the next one with it
    const same = [...text].every((x) => x === text[0]);
    const from = same ? at + 1 : at;
    const n = flat.findIndex((_, i) => plain(flat[(i + from) % flat.length].name).startsWith(same ? text[0] : text));
    if (n >= 0) setAt((n + from) % flat.length);
  };

  return (
    <div ref={box} className="pk-in" onKeyDown={onKeyDown}>
      {long && (
        <div className="s-find pk-find">
          <SymSearch />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? `${id}-${at}` : undefined}
            aria-label={`Search: ${label}`}
            placeholder="Search"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            value={query}
            onChange={(e) => (setQuery(e.target.value), setAt(0))}
          />
          {query && (
            <button type="button" className="m-icon m-state" aria-label="Clear the search" onClick={() => (setQuery(''), setAt(0), box.current?.querySelector('input')?.focus())}>
              <SymClose />
            </button>
          )}
        </div>
      )}
      {flat.length ? (
        <Options id={id} label={label} groups={found} value={value} at={at} onAt={setAt} onPick={onPick} columns={q ? Math.min(columns, found.length) : columns} focus={touch || !long} />
      ) : (
        <p className="pk-none" role="status">
          Nothing by that name.
        </p>
      )}
    </div>
  );
}

/* ---- the fields --------------------------------------------------------------- */

interface PickProps extends Omit<ComponentProps<typeof Field>, 'label' | 'children' | 'tag' | 'group' | 'end'> {
  label: string;
  value: string;
  onChange: (id: string) => void;
  groups: PickGroup[];
}

/**
 * One of a list, which opens from its cell. Long ones are searched and take
 * the columns that fit; the group of what is chosen is said beside it.
 */
export function Pick({ label, hint, bad, size, id, value, onChange, groups }: PickProps) {
  const auto = useId();
  const at = id ?? auto;
  const button = useRef<HTMLButtonElement>(null);
  const [cell, setCell] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState<false | 'beside' | 'sheet'>(false);
  /** Changed here, not by the page: then the new one comes in. */
  const [fresh, setFresh] = useState(false);
  const all = groups.reduce((n, g) => n + g.options.length, 0);
  const home = groups.find((g) => g.options.some((o) => o.id === value));
  const chosen = home?.options.find((o) => o.id === value);
  const named = groups.filter((g) => g.name).length;
  const columns = all > 10 ? Math.min(named || 1, all > 30 ? 3 : 2) : 1;

  const show = () => {
    const el = button.current!.closest<HTMLElement>('.s-f')!;
    setCell(el);
    setOpen(window.matchMedia('(pointer: coarse), (max-width: 599.98px)').matches ? 'sheet' : 'beside');
  };
  const close = (back = true) => {
    setOpen(false);
    if (back) button.current?.focus({ preventScroll: true });
  };
  const pick = (o: PickOption) => {
    close();
    if (o.id === value) return;
    setFresh(true);
    onChange(o.id);
  };
  // a wide cell holds more of them
  const fit = cell && open !== 'sheet' ? clamp(Math.floor(cell.offsetWidth / COLUMN), columns, Math.max(columns, Math.min(named || 1, Math.ceil(all / 6)))) : columns;
  const chooser = (touch: boolean) => <Chooser id={`${at}-o`} label={label} groups={groups} value={value} onPick={pick} onClose={close} columns={touch ? 1 : fit} touch={touch} />;

  return (
    <Field id={at} label={label} hint={hint} bad={bad} size={size}>
      <button
        ref={button}
        type="button"
        id={at}
        className="s-open pk-open"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={!!open}
        aria-controls={open ? `${at}-o` : undefined}
        aria-describedby={bad || hint ? `${at}-h` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => !open && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && (e.preventDefault(), show())}
      >
        <span key={value} className={fresh ? 'fresh' : undefined}>
          {chosen?.name ?? 'Choose one'}{' '}
          {chosen && (home?.name ?? chosen.note) && <small>{home?.name ?? chosen.note}</small>}
        </span>
        {chosen?.end && <b>{chosen.end}</b>}
        <SymKeyboardArrowDown />
      </button>
      {cell && open !== 'sheet' && (
        <Float cell={cell} open={open === 'beside'} columns={columns} onLeave={() => close(false)}>
          {chooser(false)}
        </Float>
      )}
      {cell &&
        createPortal(
          <Sheet open={open === 'sheet'} onClose={close} label={label} className={all > LONG ? 'pk-sheet long' : 'pk-sheet'}>
            <h2 className="t-title-l em">{label}</h2>
            {chooser(true)}
          </Sheet>,
          document.body,
        )}
    </Field>
  );
}

/** The emails of the clients, each once, to suggest them. */
export const emailsOf = (clients: { name: string; email: string }[]) => [...new Map(clients.filter((c) => c.email).map((c) => [c.email, { name: c.email, note: c.name }])).values()];

/** A text with what was written there before: it suggests while it is typed, and anything else can be written. */
export function Suggest({ known, value, onChange, ...text }: Omit<ComponentProps<typeof Text>, 'list'> & { id: string; label: string; known: Omit<PickOption, 'id' | 'end'>[] }) {
  const [cell, setCell] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  /** -1: none yet, so Enter keeps what is typed. */
  const [at, setAt] = useState(-1);
  const q = value.trim();
  const options = useMemo(() => {
    const some = known.map((o) => ({ ...o, id: o.name })).filter((o) => !q || matches(q, o.name, o.note));
    return some.length === 1 && plain(some[0].name) === plain(q) ? [] : some.slice(0, 6);
  }, [known, q]);
  const on = open && options.length > 0;
  const list = `${text.id}-o`;
  const groups = useMemo(() => [{ options }], [options]);

  const show = (el: HTMLElement) => (setCell(el.closest<HTMLElement>('.s-f')), setOpen(true));
  const pick = (o: PickOption) => (onChange(o.name), setOpen(false), setAt(-1));
  return (
    <>
      <Text
        {...text}
        value={value}
        onChange={(v) => {
          onChange(v);
          setAt(-1);
          show(document.getElementById(text.id)!);
        }}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={on}
        aria-controls={on ? list : undefined}
        aria-activedescendant={on && at >= 0 ? `${list}-${at}` : undefined}
        onClick={(e) => show(e.currentTarget)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (way && options.length) {
            e.preventDefault();
            if (!on) return show(e.currentTarget), setAt(way > 0 ? 0 : options.length - 1);
            // past the last one it goes back to what was typed
            return setAt((n) => ((n + 1 + way + options.length + 1) % (options.length + 1)) - 1);
          }
          if (!on) return;
          if (e.key === 'Enter' && at >= 0) (e.preventDefault(), pick(options[at]));
          else if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setOpen(false));
        }}
      />
      {cell && (
        <Float cell={cell} open={on} onLeave={() => setOpen(false)}>
          <div className="pk-in">
            <Options id={list} label={`Suggestions: ${text.label}`} groups={groups} at={at} onAt={setAt} onPick={pick} />
          </div>
        </Float>
      )}
    </>
  );
}
