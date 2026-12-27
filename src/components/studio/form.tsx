'use client';

/*
 * The pieces every Studio form is made of. A form is a column of cards; a card
 * holds rows of fields; a field is a label, its control and one line of help,
 * always at the same distances. Fields that share a row line up whatever the
 * length of their labels (see .fields in studio.css).
 */
import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import type { Bi } from '@/lib/content-types';
import { IconClose } from '@/components/icons';
import { useUnsavedGuard } from './SaveBar';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Up = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M6 14.5l6-6 6 6" /></svg>;
export const Down = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>;
export const Plus = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M12 5.5v13M5.5 12h13" /></svg>;

/* ---- cards ---------------------------------------------------------------- */

export function Card({ id, title, hint, aside, dark, n, children }: { id?: string; title: ReactNode; hint?: ReactNode; aside?: ReactNode; dark?: boolean; /** its place in a form made in order */ n?: number; children?: ReactNode }) {
  return (
    <section className={`card${dark ? ' dark' : ''}`} id={id}>
      <header>
        <div>
          <h2>
            {n && <i>{n}</i>}
            {title}
          </h2>
          {hint && <p>{hint}</p>}
        </div>
        {aside && <div className="acts">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export const Fields = ({ children, one }: { children: ReactNode; /** a single column */ one?: boolean }) => <div className={`fields${one ? ' one' : ''}`}>{children}</div>;

/* ---- one field ------------------------------------------------------------- */

interface Base {
  label: ReactNode;
  hint?: ReactNode;
  /** What is wrong with it; takes the place of the hint. */
  bad?: ReactNode;
  /** Takes the whole row. */
  wide?: boolean;
}

export function Field({ label, hint, bad, wide, id, group, children }: Base & { id?: string; /** several controls under one label */ group?: boolean; children: ReactNode }) {
  return (
    <div className={`f${wide ? ' wide' : ''}`} role={group ? 'group' : undefined} aria-labelledby={group && id ? `${id}-l` : undefined}>
      {group ? (
        <span className="lbl" id={id && `${id}-l`}>
          {label}
        </span>
      ) : (
        <label className="lbl" htmlFor={id}>
          {label}
        </label>
      )}
      {children}
      {(bad || hint) && (
        <span className={`fhint${bad ? ' bad' : ''}`} id={id && `${id}-h`}>
          {bad || hint}
        </span>
      )}
    </div>
  );
}

type Typed<T> = Base & { value: string; onChange: (v: string) => void } & Omit<T, 'onChange' | 'value'>;

export function Text({ label, hint, bad, wide, id, value, onChange, prefix, suffix, ...rest }: Typed<InputHTMLAttributes<HTMLInputElement>> & { prefix?: string; suffix?: string }) {
  const auto = useId();
  const at = id ?? auto;
  const input = <input id={at} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad ? true : undefined} aria-describedby={bad || hint ? `${at}-h` : undefined} {...rest} />;
  return (
    <Field id={at} label={label} hint={hint} bad={bad} wide={wide}>
      {prefix || suffix ? (
        <div className="affix">
          {prefix && <span aria-hidden="true">{prefix}</span>}
          {input}
          {suffix && <span aria-hidden="true">{suffix}</span>}
        </div>
      ) : (
        input
      )}
    </Field>
  );
}

/** A number with its unit beside it. Empty is null. */
export function Num({ value, onChange, min = 0, max, step = 1, ...rest }: Base & { id?: string; value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; step?: number; prefix?: string; suffix?: string; placeholder?: string }) {
  return (
    <Text
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      value={value === null ? '' : String(value)}
      onChange={(v) => onChange(v === '' ? null : Math.min(max ?? Infinity, Math.max(min, Number(v) || 0)))}
      {...rest}
    />
  );
}

/** A text that grows with what is written, so nothing is ever cut. */
export function Area({ label, hint, bad, wide = true, id, value, onChange, ...rest }: Typed<TextareaHTMLAttributes<HTMLTextAreaElement>>) {
  const auto = useId();
  const at = id ?? auto;
  return (
    <Field id={at} label={label} hint={hint} bad={bad} wide={wide}>
      <textarea id={at} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={bad || hint ? `${at}-h` : undefined} {...rest} />
    </Field>
  );
}

export function Pick({ label, hint, bad, wide, id, value, onChange, children, ...rest }: Typed<SelectHTMLAttributes<HTMLSelectElement>>) {
  const auto = useId();
  const at = id ?? auto;
  return (
    <Field id={at} label={label} hint={hint} bad={bad} wide={wide}>
      <select id={at} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={bad || hint ? `${at}-h` : undefined} {...rest}>
        {children}
      </select>
    </Field>
  );
}

/* ---- one of a few, and on or off -------------------------------------------- */

export interface Option<K> {
  id: K;
  name: ReactNode;
  n?: number;
}

export function Seg<K extends string | number>({ options, value, onChange, label }: { options: readonly Option<K>[]; value: K; onChange: (k: K) => void; label?: string }) {
  return (
    <div className="seg" role={label ? 'group' : undefined} aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.name}
          {o.n !== undefined && <em>{o.n}</em>}
        </button>
      ))}
    </div>
  );
}

export function Choice<K extends string | number>({ label, hint, wide, ...seg }: Base & { options: readonly Option<K>[]; value: K; onChange: (k: K) => void }) {
  const id = useId();
  return (
    <Field id={id} group label={label} hint={hint} wide={wide}>
      <Seg {...seg} />
    </Field>
  );
}

export const LANGS = [
  { id: 'es', name: 'Español' },
  { id: 'en', name: 'English' },
] as const;

/** On or off. The whole row can be pressed. */
export function Switch({ label, hint, on, set, disabled }: { label: ReactNode; hint?: ReactNode; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" className="sw" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} />
    </label>
  );
}

/* ---- a text in both languages ------------------------------------------------ */

/**
 * One text, written in Spanish and in English inside the same field. While the
 * English is empty it shows, in grey, the Spanish that visitors will read.
 */
export function Both({ label, hint, bad, v, on, area, list, maxLength, placeholder }: Base & { v: Bi; on: (v: Bi) => void; area?: boolean; list?: string; maxLength?: number; placeholder?: string }) {
  const id = useId();
  // without `area` it is one line of text: it still grows on screen, but Enter adds nothing
  const half = (lang: 'es' | 'en') => {
    const props = {
      'aria-label': `${typeof label === 'string' ? label : 'Text'}, ${lang === 'es' ? 'Spanish' : 'English'}`,
      lang,
      maxLength,
      value: v[lang],
      placeholder: lang === 'en' ? v.es.trim() || 'Same as the Spanish' : placeholder,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => on({ ...v, [lang]: area ? e.target.value : e.target.value.replace(/\s*\n\s*/g, ' ') }),
    };
    return (
      <label className="tongue">
        <b aria-hidden="true">{lang.toUpperCase()}</b>
        {list ? <input {...props} list={`${list}-${lang}`} /> : <textarea {...props} rows={area ? 3 : 1} className={area ? undefined : 'line'} onKeyDown={(e) => !area && e.key === 'Enter' && e.preventDefault()} />}
      </label>
    );
  };
  return (
    <Field id={id} group wide label={label} hint={hint} bad={bad}>
      <div className="both">
        {half('es')}
        {half('en')}
      </div>
    </Field>
  );
}

/* ---- questions, errors and windows -------------------------------------------- */

export const Wrong = ({ children }: { children?: ReactNode }) =>
  children ? (
    <p className="err" role="alert">
      {children}
    </p>
  ) : null;

/** A question asked in place, before something that can't be taken back. */
export function Confirm({ children, yes, onYes, onNo, pending, ready = true, error }: { children: ReactNode; yes: string; onYes: () => void; onNo: () => void; pending?: boolean; ready?: boolean; error?: string }) {
  return (
    <div className="confirm">
      {children}
      <Wrong>{error}</Wrong>
      <div className="acts">
        <button type="button" className="pill solid" disabled={pending || !ready} onClick={onYes}>
          {yes}
        </button>
        <button type="button" className="pill quiet" disabled={pending} onClick={onNo}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * A window over the page for one thing: a photo, a note, the look of a
 * gallery. Escape and Close leave it; with something unsaved it asks first.
 */
export function Dialog({ title, onClose, dirty = false, onSave, size = '', foot, children }: { title: ReactNode; onClose: () => void; dirty?: boolean; onSave?: () => void; size?: '' | 'wide' | 'slim'; foot: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useUnsavedGuard(dirty, onSave);
  useEffect(() => {
    const el = box.current;
    if (el && !el.open) el.showModal();
  }, []);
  const leave = () => {
    if (!dirty || window.confirm('Leave without saving these changes?')) onClose();
  };
  return (
    <dialog
      ref={box}
      className={`dlg ${size}`}
      aria-label={typeof title === 'string' ? title : undefined}
      onCancel={(e) => {
        // a file picker or a window inside this one also sends its cancel up here
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        leave();
      }}
      onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" className="ib" aria-label="Close" onClick={leave}>
          <IconClose />
        </button>
      </header>
      <div className="dbody">{children}</div>
      <footer>{foot}</footer>
    </dialog>
  );
}
