'use client';

import { useEffect, useRef } from 'react';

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
    <div className="find">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5 5" />
      </svg>
      <input ref={ref} type="search" value={value} placeholder={label} aria-label={label} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onChange('')} />
      {!value && <kbd aria-hidden="true">/</kbd>}
    </div>
  );
}

/** Filters with how many there are of each. An empty one is left out, except the first and the one in use. */
export function Chips<K extends string>({ options, value, onChange, label }: { options: { id: K; name: string; n: number }[]; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options
        .filter((o, i) => !i || o.n || o.id === value)
        .map((o) => (
          <button key={o.id} type="button" className="chip" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.name} <em>{o.n}</em>
          </button>
        ))}
    </div>
  );
}
