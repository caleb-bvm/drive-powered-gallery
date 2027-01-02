'use client';

import { useEffect, useState } from 'react';
import { unstable_isUnrecognizedActionError as isOldPage } from 'next/navigation';
import { checkCode } from '@/app/studio/actions';
import { normalizeCode, suggestCode } from '@/lib/codes';
import { Text } from './form';

export type CodeStatus = { ok: boolean; msg: string; bad: boolean };

const IDLE = 'Not case sensitive. The client sees it as six boxes.';

/** A code typed by Michael: 6 letters/numbers, unique across albums, warned if weak. */
export function CodeField({
  id,
  label,
  value,
  onChange,
  albumId,
  placeholder,
  idle = IDLE,
  bad,
  from,
  size,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string, status: CodeStatus) => void;
  albumId?: string;
  placeholder?: string;
  idle?: string;
  /** Wrong for a reason the form knows, such as being the other code. */
  bad?: string;
  /** The client's name: offers to make a code from it. */
  from?: string;
  size?: 's' | 'm' | 'l' | 'full';
}) {
  const [status, setStatus] = useState<CodeStatus>({ ok: false, msg: idle, bad: false });
  /** The check did not come back: `old` when the site was updated after this page was opened. */
  const [failed, setFailed] = useState<null | 'old' | 'offline'>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true;
    const v = normalizeCode(value);
    setFailed(null);
    if (!v) {
      setStatus({ ok: false, msg: idle, bad: false });
      return;
    }
    if (v.length < 6) {
      setStatus({ ok: false, msg: `${6 - v.length} more to go.`, bad: false });
      return;
    }
    // complete: what was said while it was short must not stay if the answer is late or never comes
    setStatus({ ok: false, msg: 'Checking…', bad: false });
    const t = setTimeout(async () => {
      const r = await checkCode(v, albumId).catch((e: unknown) => {
        if (live) setFailed(isOldPage(e) ? 'old' : 'offline');
        return null;
      });
      if (!live || !r) return;
      const s: CodeStatus =
        r.state === 'taken'
          ? { ok: false, msg: `Already used by ${'owner' in r ? r.owner : 'another album'}. Pick another.`, bad: true }
          : r.state === 'same'
            ? { ok: false, msg: 'That is the current code.', bad: false }
            : r.state === 'weak'
              ? { ok: true, msg: 'Works, but it is easy to guess. Mixing letters and numbers is safer.', bad: false }
              : r.state === 'ok'
                ? { ok: true, msg: 'Good. Nobody else has this code.', bad: false }
                : { ok: false, msg: idle, bad: false };
      setStatus(s);
      onChange(v, s);
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, albumId, tries]);

  const trouble = failed && (
    <>
      {failed === 'old' ? 'The Studio was updated while this page was open. Reload it and type the code again.' : 'The code could not be checked.'}{' '}
      <button type="button" className="m-btn text xs m-state" onClick={() => (failed === 'old' ? window.location.reload() : setTries((n) => n + 1))}>
        {failed === 'old' ? 'Reload' : 'Check again'}
      </button>
    </>
  );
  const wrong = trouble || (status.bad ? status.msg : bad);

  return (
    <Text
      id={id}
      label={label}
      size={size}
      className="ch-code"
      after={
        from !== undefined && (
          <button type="button" className="m-btn tonal xs m-state" onClick={() => onChange(suggestCode(from), { ok: false, msg: '', bad: false })}>
            {value ? 'Another' : 'Suggest one'}
          </button>
        )
      }
      maxLength={6}
      placeholder={placeholder && `e.g. ${placeholder}`}
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      value={value}
      hint={<span aria-live="polite">{status.msg}</span>}
      bad={wrong ? <span aria-live="polite">{wrong}</span> : undefined}
      onChange={(v) => onChange(normalizeCode(v), { ok: false, msg: '', bad: false })}
    />
  );
}
