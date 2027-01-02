'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface Question {
  title: string;
  text?: string;
  yes: string;
  no?: string;
  /** It can't be undone, and the button says so with its colour. */
  bad?: boolean;
}
const Ctx = createContext<(q: Question) => Promise<boolean>>(async () => true);

/** Asks over everything else and waits for the answer: const ask = useAsk(); if (await ask({ … })) … */
export const useAsk = () => useContext(Ctx);

/** What is asked before leaving something that isn't saved. */
export const LEAVE: Question = { title: 'Leave without saving?', text: 'What you changed here will be lost.', yes: 'Leave', no: 'Stay' };

export function AskHost({ children }: { children: ReactNode }) {
  const [q, setQ] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
  /** Answered, on its way out. */
  const [off, setOff] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const ask = useCallback(
    (now: Question) =>
      new Promise<boolean>((done) =>
        setQ((was) => {
          was?.answer(false);
          return { ...now, answer: done };
        }),
      ),
    [],
  );
  useEffect(() => {
    setOff(false);
    if (q && !box.current?.open) box.current?.showModal();
  }, [q]);
  const end = (yes: boolean) => {
    if (!q || off) return;
    setOff(true);
    q.answer(yes);
    // closed before it goes, so the keyboard returns to what was pressed. Another question may have come meanwhile
    setTimeout(() => setQ((now) => (now === q ? (box.current?.close(), null) : now)), 150);
  };
  return (
    <Ctx.Provider value={ask}>
      {children}
      {q && (
        <dialog ref={box} className={off ? 's-ask off' : 's-ask'} role="alertdialog" aria-labelledby="ask-t" aria-describedby={q.text ? 'ask-d' : undefined} onCancel={(e) => (e.preventDefault(), end(false))} onClose={() => end(false)} onKeyDown={(e) => e.stopPropagation()}>
          <h2 id="ask-t" className="t-headline-s em">
            {q.title}
          </h2>
          {q.text && (
            <p id="ask-d" className="t-body-m muted">
              {q.text}
            </p>
          )}
          <div className="s-acts">
            <button type="button" className="m-btn text m-state" autoFocus onClick={() => end(false)}>
              {q.no ?? 'Cancel'}
            </button>
            <button type="button" className={`m-btn m-state${q.bad ? ' bad' : ''}`} onClick={() => end(true)}>
              {q.yes}
            </button>
          </div>
        </dialog>
      )}
    </Ctx.Provider>
  );
}
