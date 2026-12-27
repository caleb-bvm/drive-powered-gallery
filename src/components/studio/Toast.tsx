'use client';

import { useRef, useState } from 'react';

export function useToast(): [(s: string) => void, React.ReactElement] {
  const [msg, setMsg] = useState('');
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (s: string) => {
    setMsg(s);
    clearTimeout(t.current);
    // long messages stay long enough to read
    t.current = setTimeout(() => setMsg(""), Math.min(8000, Math.max(2500, 1200 + s.length * 55)));
  };
  return [
    say,
    <div key="toast" className={`toast${msg ? ' on' : ''}`} role="status">
      {msg}
    </div>,
  ];
}
