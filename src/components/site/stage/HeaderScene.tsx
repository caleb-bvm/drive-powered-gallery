'use client';

/*
 * What moves behind a client's name, over the whole header of their gallery, on
 * its show and in the previews of the Studio. It goes right inside the header,
 * which needs a place of its own (position and z-index); the name it is drawn
 * around carries data-name, and small words to be kept clear, data-words.
 *
 * A device that can't draw it gets the drawing around the name (NameMark).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { HeaderId } from '@/lib/gallery-look';
import { NameMark } from '../retro/NameMark';

export function HeaderScene({ kind, look = '', delay, rest }: { kind: HeaderId; /** changes when the colours do */ look?: string; delay?: number; rest?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = canvas.current;
    const words = el?.parentElement?.querySelector<HTMLElement>('[data-name]');
    if (!el || !words || kind === 'none') return;
    let end: (() => void) | undefined;
    let gone = false;
    const fail = () => !gone && setName(words);
    setName(null);
    import('./engine').then((m) => !gone && (end = m.play(el, words, kind, { delay, rest, onFail: fail })), fail);
    return () => {
      gone = true;
      end?.();
    };
  }, [kind, look, delay, rest]);

  if (kind === 'none') return null;
  return (
    <>
      <canvas ref={canvas} className={`scene scene-${kind}`} aria-hidden="true" hidden={!!name} />
      {name && createPortal(<NameMark kind={kind} />, name)}
    </>
  );
}
