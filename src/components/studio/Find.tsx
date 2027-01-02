'use client';

import { useEffect, useRef } from 'react';
import { SymClose, SymSearch } from '@/components/m3/icons';

/** Lower case and without accents, so "sofia" finds "Sofía". */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Whether every word typed is somewhere in the text. */
export const matches = (query: string, ...text: (string | null | undefined)[]) => {
  const all = plain(text.filter(Boolean).join(' '));
  return plain(query).split(/\s+/).every((w) => all.includes(w));
};

/** The search field of a list. The / key goes to it, Escape empties it. */
export function Find({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]')) return;
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="s-find" role="search">
      <SymSearch />
      <input ref={ref} type="search" enterKeyHint="search" value={value} placeholder={label} aria-label={label} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && value && (e.stopPropagation(), e.preventDefault(), onChange(''))} />
      {value ? (
        <button type="button" className="m-icon m-state" aria-label="Clear the search" onClick={() => (onChange(''), ref.current?.focus())}>
          <SymClose />
        </button>
      ) : (
        <kbd aria-hidden="true">/</kbd>
      )}
    </div>
  );
}

/** Filters with how many there are of each. An empty one is left out, except the first and the one in use. */
export function Chips<K extends string>({ options, value, onChange, label }: { options: { id: K; name: string; n?: number }[]; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="m-chips s-chips" role="group" aria-label={label}>
      {options
        .filter((o, i) => !i || o.n !== 0 || o.id === value)
        .map((o) => (
          <button key={o.id} type="button" className="m-chip m-state" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.name}
            {o.n !== undefined && <small>{o.n}</small>}
          </button>
        ))}
    </div>
  );
}
