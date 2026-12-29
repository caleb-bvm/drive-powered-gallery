'use client';

/*
 * The pieces every Studio form is made of. A form is a printed slip: a card
 * whose fields are cells that touch each other, with the label inside the cell,
 * above what is typed. Cells grow until their row is full, so a form never
 * leaves a hole, on a computer or on a phone (see .fields in studio.css).
 */
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, type CSSProperties } from 'react';
import type { Bi } from '@/lib/content-types';
import { IconClose, IconMinus, IconPlus } from '@/components/icons';
import { useUnsavedGuard } from './SaveBar';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Up = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M6 14.5l6-6 6 6" /></svg>;
export const Down = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>;
export const Plus = () => <svg viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M12 5.5v13M5.5 12h13" /></svg>;
export const Tick = () => <svg viewBox="0 0 24 24" {...S} strokeWidth={2.4} aria-hidden="true"><path d="M5.5 12.5l4.5 4.5 8.5-10" /></svg>;

/* ---- cards ---------------------------------------------------------------- */

export function Card({ id, title, hint, aside, dark, children }: { id?: string; title?: ReactNode; hint?: ReactNode; aside?: ReactNode; dark?: boolean; children?: ReactNode }) {
  return (
    <section className={`card${dark ? ' dark' : ''}`} id={id}>
      {(title || aside) && (
        <header>
          <div>
            {title && <h2>{title}</h2>}
            {hint && <p>{hint}</p>}
          </div>
          {aside && <div className="acts">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Cells side by side. They wrap when there is no room, and each row is always full. */
export const Fields = ({ children, label }: { children: ReactNode; /** a name for the group, over its cells */ label?: ReactNode }) => (
  <>
    {label && <h3 className="flabel">{label}</h3>}
    <div className="fields">{children}</div>
  </>
);

/* ---- one field ------------------------------------------------------------- */

interface Base {
  label: ReactNode;
  /** Said after the label: a unit, a language, "optional". */
  tag?: ReactNode;
  hint?: ReactNode;
  /** What is wrong with it; takes the place of the hint. */
  bad?: ReactNode;
  /** Room it asks for before the row wraps. `full` takes a row of its own. */
  size?: 's' | 'm' | 'l' | 'full';
}

export function Field({ label, tag, hint, bad, size = 'm', id, group, children }: Base & { id?: string; /** several controls under one label */ group?: boolean; children: ReactNode }) {
  const words = (
    <>
      <span>{label}</span>
      {tag && <small>{tag}</small>}
    </>
  );
  const under = (bad || hint) && (
    <span className={`fhint${bad ? ' bad' : ''}`} id={id && `${id}-h`}>
      {bad || hint}
    </span>
  );
  const name = `f ${size}${bad ? ' wrong' : ''}`;
  return group ? (
    <div className={name} role="group" aria-labelledby={id && `${id}-l`}>
      <span className="lbl" id={id && `${id}-l`}>
        {words}
      </span>
      {children}
      {under}
    </div>
  ) : (
    // pressing anywhere in the cell goes to its field
    <div
      className={`${name} type`}
      onClick={(e) => {
        if (e.target === e.currentTarget && id) document.getElementById(id)?.focus();
      }}
    >
      <label className="lbl" htmlFor={id}>
        {words}
      </label>
      {children}
      {under}
    </div>
  );
}

type Typed<T> = Base & { value: string; onChange: (v: string) => void; /** An example, shown while it is empty */ eg?: string } & Omit<T, 'onChange' | 'value' | 'size'>;

const example = (eg?: string) => (eg ? `e.g. ${eg}` : undefined);
const described = (id: string, p: Base) => (p.bad || p.hint ? `${id}-h` : undefined);

export function Text({ label, tag, hint, bad, size, id, value, onChange, prefix, eg, after, ...rest }: Typed<InputHTMLAttributes<HTMLInputElement>> & { prefix?: string; /** a button at the end of the line */ after?: ReactNode }) {
  const auto = useId();
  const at = id ?? auto;
  return (
    <Field id={at} label={label} tag={tag} hint={hint} bad={bad} size={size}>
      <div className="line">
        {prefix && <span aria-hidden="true">{prefix}</span>}
        <input id={at} value={value} placeholder={example(eg)} onChange={(e) => onChange(e.target.value)} aria-invalid={bad ? true : undefined} aria-describedby={described(at, { label, hint, bad })} {...rest} />
        {after}
      </div>
    </Field>
  );
}

/** A number with its unit beside the label, typed or changed with the two buttons. Empty is null. */
export function Num({ value, onChange, min = 0, max = Infinity, step = 1, unit, prefix, size = 's', ...rest }: Omit<Base, 'tag'> & { id?: string; value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; step?: number; unit?: string; prefix?: string; placeholder?: string }) {
  const [text, setText] = useState<string | null>(null);
  const name = typeof rest.label === 'string' ? rest.label : 'number';
  const fit = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  // from the grid of the step: 7 with a step of 5 goes to 10, not to 12
  const by = (dir: 1 | -1) => {
    const n = (value ?? 0) / step;
    onChange(fit((dir > 0 ? Math.floor(n + 1e-6) + 1 : Math.ceil(n - 1e-6) - 1) * step));
  };
  return (
    <Text
      {...rest}
      size={size}
      tag={unit}
      prefix={prefix}
      inputMode="decimal"
      autoComplete="off"
      value={text ?? (value === null ? '' : String(value))}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setText(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        setText(null);
        by(e.key === 'ArrowUp' ? 1 : -1);
      }}
      onChange={(v) => {
        const t = v.replace(',', '.').replace(/[^\d.]/g, '');
        setText(t);
        onChange(t === '' ? null : fit(Number(t) || 0));
      }}
      after={
        <span className="step2">
          <button type="button" tabIndex={-1} aria-label={`Less: ${name}`} disabled={(value ?? 0) <= min} onClick={() => (setText(null), by(-1))}>
            <IconMinus />
          </button>
          <button type="button" tabIndex={-1} aria-label={`More: ${name}`} disabled={(value ?? 0) >= max} onClick={() => (setText(null), by(1))}>
            <IconPlus />
          </button>
        </span>
      }
    />
  );
}

/** A year: typed, or one more and one less. Only a whole year counts; empty is none. */
export function Year({ value, onChange, label = 'Year' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const [text, setText] = useState<string | null>(null);
  const by = (n: number) => (setText(null), onChange(value ? String(Math.min(2099, Math.max(1900, Number(value) + n))) : String(new Date().getFullYear())));
  return (
    <Text
      label={label}
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      eg={String(new Date().getFullYear())}
      value={text ?? value}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setText(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        by(e.key === 'ArrowUp' ? 1 : -1);
      }}
      onChange={(v) => {
        const t = v.replace(/\D/g, '');
        setText(t);
        if (!t || /^(19|20)\d{2}$/.test(t)) onChange(t);
      }}
      after={
        <span className="step2">
          <button type="button" tabIndex={-1} aria-label="The year before" onClick={() => by(-1)}>
            <IconMinus />
          </button>
          <button type="button" tabIndex={-1} aria-label="The year after" onClick={() => by(1)}>
            <IconPlus />
          </button>
        </span>
      }
    />
  );
}

/** A text that grows with what is written, so nothing is ever cut. */
export function Area({ label, tag, hint, bad, size = 'full', id, value, onChange, eg, ...rest }: Typed<TextareaHTMLAttributes<HTMLTextAreaElement>>) {
  const auto = useId();
  const at = id ?? auto;
  return (
    <Field id={at} label={label} tag={tag} hint={hint} bad={bad} size={size}>
      <textarea id={at} rows={2} value={value} placeholder={example(eg)} onChange={(e) => onChange(e.target.value)} aria-describedby={described(at, { label, hint, bad })} {...rest} />
    </Field>
  );
}

export function Pick({ label, tag, hint, bad, size, id, value, onChange, children, eg: _, ...rest }: Typed<SelectHTMLAttributes<HTMLSelectElement>>) {
  const auto = useId();
  const at = id ?? auto;
  return (
    <Field id={at} label={label} tag={tag} hint={hint} bad={bad} size={size}>
      <select id={at} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={described(at, { label, hint, bad })} {...rest}>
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

export function Choice<K extends string | number>({ label, tag, hint, size, ...seg }: Base & { options: readonly Option<K>[]; value: K; onChange: (k: K) => void }) {
  const id = useId();
  return (
    <Field id={id} group label={label} tag={tag} hint={hint} size={size}>
      <Seg {...seg} />
    </Field>
  );
}

export const LANGS = [
  { id: 'es', name: 'Español' },
  { id: 'en', name: 'English' },
] as const;

/** On or off. The whole cell can be pressed. */
export function Switch({ label, hint, on, set, disabled, size = 'l' }: { label: ReactNode; hint?: ReactNode; on: boolean; set: (v: boolean) => void; disabled?: boolean; size?: Base['size'] }) {
  return (
    <label className={`toggle ${size}`}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" className="sw" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} />
    </label>
  );
}

/* ---- a text in both languages ------------------------------------------------ */

/** One text in Spanish and in English: two cells that go together. */
export function Both({ label, hint, bad, v, on, area, maxLength, eg, short }: { label: string; hint?: ReactNode; bad?: ReactNode; v: Bi; on: (v: Bi) => void; area?: boolean; /** a few words: both languages share the row on a phone too */ short?: boolean; maxLength?: number; /** an example, in Spanish */ eg?: string }) {
  const id = useId();
  const half = (lang: 'es' | 'en') => {
    const at = `${id}-${lang}`;
    const under = lang === 'es' ? { hint, bad } : {};
    const props = {
      id: at,
      lang,
      maxLength,
      'aria-label': `${label}, ${lang === 'es' ? 'Spanish' : 'English'}`,
      'aria-describedby': under.hint || under.bad ? `${at}-h` : undefined,
      value: v[lang],
      placeholder: lang === 'es' ? example(eg) : 'Same as Spanish',
      // without `area` it is one line of text: it still grows on screen, but Enter adds nothing
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => on({ ...v, [lang]: area ? e.target.value : e.target.value.replace(/\s*\n\s*/g, ' ') }),
    };
    return (
      <Field id={at} label={label} tag={<b>{lang.toUpperCase()}</b>} size="l" {...under}>
        <textarea {...props} rows={area ? 2 : 1} className={area ? undefined : 'one'} onKeyDown={(e) => !area && e.key === 'Enter' && e.preventDefault()} />
      </Field>
    );
  };
  return (
    <div className={`pair${short ? ' short' : ''}`}>
      {half('es')}
      {half('en')}
    </div>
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

/** How long a window takes to go off (.dlg.off in studio.css). */
const OFF_MS = 150;

/**
 * A window over the page for one thing: a photo, a note, the look of a
 * gallery. Escape and Close leave it; with something unsaved it asks first.
 */
export function Dialog({ title, nav, onClose, dirty = false, onSave, size = '', ratio, foot, children }: { title: ReactNode; /** beside the title: previous and next */ nav?: ReactNode; onClose: () => void; dirty?: boolean; onSave?: () => void; size?: '' | 'wide' | /** several parts, one at a time, beside a preview: keeps its height */ 'parts' | 'tall' | /** a list to choose from: keeps its height while it is filtered */ 'wide list' | 'photo beside' | 'photo beside more' | 'photo over' | 'photo over more'; /** the shape of the photo it is about, which gives the window its own */ ratio?: number; foot?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const [off, setOff] = useState(false);
  useUnsavedGuard(dirty, onSave);
  useEffect(() => {
    const el = box.current;
    if (el && !el.open) el.showModal();
  }, []);
  const leave = () => {
    if (off || (dirty && !window.confirm('Leave without saving these changes?'))) return;
    setOff(true);
    setTimeout(onClose, OFF_MS);
  };
  return (
    <dialog
      ref={box}
      className={`dlg ${size}${off ? ' off' : ''}`}
      style={ratio ? ({ '--r': ratio } as CSSProperties) : undefined}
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
        {nav}
        <button type="button" className="ib" aria-label="Close" onClick={leave}>
          <IconClose />
        </button>
      </header>
      <div className="dbody">{children}</div>
      {foot && <footer>{foot}</footer>}
    </dialog>
  );
}

/** A figure that runs to its new value when it changes. */
export function Count({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const now = useRef(value);
  useEffect(() => {
    const from = now.current;
    if (from === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      now.current = value;
      return setShown(value);
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 320));
      now.current = k === 1 ? value : Math.round((from + (value - from) * (1 - (1 - k) ** 3)) / 100) * 100;
      setShown(now.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(shown)}</>;
}
