'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { THROUGH } from '@/components/m3/Page';
import { LEAVE, useAsk } from './Ask';

const GUARD = 'mgUnsaved';

/**
 * Keeps unsaved edits from being lost: asks before a Studio link, the
 * browser's Back button, a reload or closing the tab takes you away, and
 * saves with Ctrl+S (Cmd+S on a Mac).
 */
export function useUnsavedGuard(dirty: boolean, onSave?: () => void) {
  const ask = useAsk();
  const router = useRouter();
  const live = useRef({ dirty, onSave, ask, router });
  live.current = { dirty, onSave, ask, router };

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
      e.preventDefault();
      e.stopPropagation();
      live.current.ask(LEAVE).then((yes) => {
        if (!yes) return;
        window.removeEventListener('beforeunload', onUnload);
        live.current.router.push(to.pathname + to.search + to.hash, { transitionTypes: THROUGH });
      });
    };

    // Back button: an extra history entry catches it while there are changes
    if (!window.history.state?.[GUARD]) window.history.pushState({ ...window.history.state, [GUARD]: true }, '');
    let leaving = false;
    const onPop = () => {
      if (leaving || window.history.state?.[GUARD]) return;
      // the page stays where it is until the answer comes
      window.history.pushState({ ...window.history.state, [GUARD]: true }, '');
      live.current.ask(LEAVE).then((yes) => {
        if (!yes) return;
        leaving = true;
        window.removeEventListener('beforeunload', onUnload);
        window.history.go(-2);
      });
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
 * The one way every Studio editor saves: a toolbar that comes up over the page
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
  extra?: ReactNode;
}) {
  useUnsavedGuard(dirty, canSave && !pending ? onSave : undefined);
  return (
    <div className={`s-save${dirty ? ' on' : ''}`} role="region" aria-label="Unsaved changes" inert={!dirty}>
      <p className={error ? 'bad' : undefined} role={error ? 'alert' : undefined}>
        {error || note}
      </p>
      <div className="s-acts">
        {onDiscard && (
          <button type="button" className="m-btn text m-state" disabled={pending} onClick={onDiscard}>
            Discard
          </button>
        )}
        {extra}
        <button type="button" className="m-btn m-state" disabled={pending || !canSave} title="Ctrl+S" onClick={onSave}>
          {pending ? 'Saving…' : label}
        </button>
      </div>
    </div>
  );
}
