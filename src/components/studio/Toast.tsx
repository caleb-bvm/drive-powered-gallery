'use client';

import { useRef, useState } from 'react';

export function useToast(): [(s: string) => void, React.ReactElement] {
  const [msg, setMsg] = useState('');
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const say = (s: string) => {
    setMsg(s);
    // shown again each time, to be over a window opened since
    if (box.current?.matches(':popover-open')) box.current.hidePopover();
    box.current?.showPopover();
    clearTimeout(t.current);
    // long messages stay long enough to read
    t.current = setTimeout(() => setMsg(""), Math.min(8000, Math.max(2500, 1200 + s.length * 55)));
  };
  return [
    say,
    <div key="toast" ref={box} popover="manual" className={`toast${msg ? ' on' : ''}`} role="status">
      {msg}
    </div>,
  ];
}
