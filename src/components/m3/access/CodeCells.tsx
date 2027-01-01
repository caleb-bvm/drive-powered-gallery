'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CODE_LENGTH, normalizeCode } from '@/lib/codes';
import { shapeVar, type ShapeId } from '../shape';

/** What each character becomes once it is written. */
const FILLED: ShapeId[] = ['cookie9', 'clover4', 'pentagon', 'cookie4', 'clover8', 'cookie7'];

interface Props {
  id: string;
  value: string;
  /** From the keyboard, a paste or the browser filling it in. */
  onChange: (code: string) => void;
  /** The last one written was refused. */
  wrong: boolean;
  busy: boolean;
  label: string;
  describedBy: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * Six cells over one real field: the keyboard of a phone, its suggestions, a paste
 * and a screen reader meet a single input, and the cells only draw what it holds.
 */
export function CodeCells({ id, value, onChange, wrong, busy, label, describedBy, inputRef }: Props) {
  const [sel, setSel] = useState<[number, number]>([0, 0]);
  const [focus, setFocus] = useState(false);
  const caret = useRef<number | null>(null);
  // as it was written: turned into capitals under the keyboard of a phone, which still holds the word, it would be written twice
  const [typed, setTyped] = useState('');
  const shown = typed.toUpperCase() === value ? typed : value;

  // written before the page was ready
  useEffect(() => {
    const early = normalizeCode(inputRef.current?.value ?? '');
    if (early && !value) onChange(early);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // what the field holds was changed, which sends the caret to the end
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || caret.current === null || document.activeElement !== el) return;
    el.setSelectionRange(caret.current, caret.current);
    setSel([caret.current, caret.current]);
    caret.current = null;
  }, [value, inputRef]);

  const read = () => {
    const el = inputRef.current;
    if (el) setSel([el.selectionStart ?? 0, el.selectionEnd ?? 0]);
  };

  const write = (el: HTMLInputElement) => {
    const at = normalizeLong(el.value.slice(0, el.selectionStart ?? el.value.length)).length;
    let raw = normalizeLong(el.value);
    const over = raw.length - CODE_LENGTH;
    let to = at;
    if (over > 0 && at < raw.length) {
      // written in the middle of a whole code: over the next one
      raw = raw.slice(0, at) + raw.slice(at + over);
    } else if (over > 0 && wrong) {
      // more after a code that was refused: another one begins
      raw = raw.slice(CODE_LENGTH);
      to = raw.length;
    }
    const next = normalizeCode(raw);
    if (el.value.toUpperCase() === next) {
      setTyped(el.value);
      onChange(next);
      return requestAnimationFrame(read);
    }
    caret.current = Math.min(to, next.length);
    if (next === value) {
      el.value = shown;
      el.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
    onChange(next);
  };

  /** A touch on a character chooses it, to write another in its place. */
  const pick = (e: React.PointerEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const box = el.getBoundingClientRect();
    const n = Math.floor(((e.clientX - box.left) / box.width) * CODE_LENGTH);
    const from = Math.min(Math.max(n, 0), value.length);
    requestAnimationFrame(() => {
      el.setSelectionRange(from, Math.min(from + 1, value.length));
      read();
    });
  };

  const on = (n: number) => focus && !busy && (sel[0] === sel[1] ? n === Math.min(sel[0], CODE_LENGTH - 1) : n >= sel[0] && n < sel[1]);

  return (
    <div className="k-code" data-wrong={wrong || undefined} data-busy={busy || undefined}>
      <div className="cells" aria-hidden="true">
        {Array.from({ length: CODE_LENGTH }, (_, n) => (
          <span key={n} className="cell" data-full={n < value.length || undefined} data-on={on(n) || undefined} style={{ '--as': shapeVar(FILLED[n % FILLED.length]), '--i': n } as React.CSSProperties}>
            {value[n] ? <b key={value[n]}>{value[n]}</b> : on(n) && <i />}
          </span>
        ))}
      </div>
      <input
        id={id}
        ref={inputRef}
        type="text"
        value={shown}
        readOnly={busy}
        inputMode="text"
        enterKeyHint="go"
        autoComplete="one-time-code"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={wrong || undefined}
        onChange={(e) => write(e.currentTarget)}
        onPaste={(e) => {
          e.preventDefault();
          const code = normalizeCode(e.clipboardData.getData('text'));
          if (busy || !code) return;
          caret.current = code.length;
          onChange(code);
        }}
        onSelect={read}
        onPointerUp={pick}
        onFocus={() => {
          setFocus(true);
          read();
        }}
        onBlur={() => setFocus(false)}
      />
    </div>
  );
}

const normalizeLong = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
