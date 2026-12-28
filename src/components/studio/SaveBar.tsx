'use client';

import { useEffect, useRef } from 'react';

const ASK = 'You have unsaved changes. Leave without saving?';
const GUARD = 'mgUnsaved';

/**
 * Keeps unsaved edits from being lost: asks before a Studio link, the
 * browser's Back button, a reload or closing the tab takes you away, and
 * saves with Ctrl+S (Cmd+S on a Mac).
 */
export function useUnsavedGuard(dirty: boolean, onSave?: () => void) {
  const live = useRef({ dirty, onSave });
  live.current = { dirty, onSave };

  // Ctrl+S / Cmd+S
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (live.current.dirty) live.current.onSave?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return;

    // Reload, close the tab, or a link that loads a whole page
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    // Links inside the Studio (the rail, "← Services" …): runs before Next's own handler
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin) return;
      if (to.pathname === location.pathname && to.search === location.search) return;
      if (!window.confirm(ASK)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // Back button: an extra history entry catches it while there are changes
    if (!window.history.state?.[GUARD]) window.history.pushState({ ...window.history.state, [GUARD]: true }, '');
    let leaving = false;
    const onPop = () => {
      if (leaving || window.history.state?.[GUARD]) return;
      if (window.confirm(ASK)) {
        leaving = true;
        window.history.back();
      } else {
        window.history.pushState({ ...window.history.state, [GUARD]: true }, '');
      }
    };

    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, [dirty]);
}

/**
 * The one way every Studio editor saves: a bar along the bottom that shows
 * while there are unsaved changes, with Discard and Save, plus the guard above.
 */
export function SaveBar({
  dirty,
  pending,
  onSave,
  onDiscard,
  label = 'Save',
  note = 'Unsaved changes',
  canSave = true,
  error,
  extra,
}: {
  dirty: boolean;
  pending?: boolean;
  onSave: () => void;
  onDiscard?: () => void;
  label?: string;
  note?: string;
  canSave?: boolean;
  /** Shown in the bar too, so a failed save is seen where you pressed Save. */
  error?: string;
  /** Another button, before the one that saves. */
  extra?: React.ReactNode;
}) {
  useUnsavedGuard(dirty, canSave && !pending ? onSave : undefined);
  return (
    <div className={`savebar gut${dirty ? ' on' : ''}`} role="region" aria-label="Unsaved changes">
      <span>
        {note}
        <small>Ctrl+S</small>
      </span>
      {error && (
        <p className="err">
          {error}
        </p>
      )}
      <div className="acts">
        {onDiscard && (
          <button className="pill quiet" disabled={pending} onClick={onDiscard}>
            Discard
          </button>
        )}
        {extra}
        <button className="pill solid" disabled={pending || !canSave} onClick={onSave}>
          {pending ? 'Saving…' : label}
        </button>
      </div>
    </div>
  );
}
