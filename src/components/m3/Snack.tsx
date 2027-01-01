'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const Say = createContext<(text: string) => void>(() => {});

/** Says something short at the bottom of the screen: const say = useSnack(); say('Saved'). */
export const useSnack = () => useContext(Say);

export function SnackHost({ children }: { children: React.ReactNode }) {
  const [snack, setSnack] = useState<{ text: string; n: number } | null>(null);
  const [out, setOut] = useState(false);
  const say = useCallback((text: string) => {
    setOut(false);
    setSnack((s) => ({ text, n: (s?.n ?? 0) + 1 }));
  }, []);
  useEffect(() => {
    if (!snack) return;
    const a = setTimeout(() => setOut(true), 3200 + snack.text.length * 30);
    const b = setTimeout(() => setSnack(null), 3400 + snack.text.length * 30);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [snack]);
  return (
    <Say.Provider value={say}>
      {children}
      <div role="status" aria-live="polite">
        {snack && (
          <div key={snack.n} popover="manual" ref={(el) => el?.showPopover?.()} className={out ? 'm-snack out' : 'm-snack'}>
            {snack.text}
          </div>
        )}
      </div>
    </Say.Provider>
  );
}
