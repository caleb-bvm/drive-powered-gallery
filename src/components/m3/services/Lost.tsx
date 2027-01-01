'use client';

import { useEffect, useState } from 'react';
import { shapeVar, type ShapeId } from '../shape';
import { calm } from '../spring';

const SHAPES: ShapeId[] = ['cookie4', 'cookie12', 'slanted', 'clover4', 'pentagon', 'cookie9', 'pill', 'cookie7', 'clover8', 'arch', 'gem', 'bun'];
const START = [0, 1, 2];

/** 404, a shape for each number. They try on a few others when the page opens and then rest; pressing one, or passing over it, goes on with the game. */
export function Lost() {
  const [at, setAt] = useState(START);
  const turn = (i: number) => setAt((a) => a.map((v, k) => (k === i ? (v + 3) % SHAPES.length : v)));

  useEffect(() => {
    if (calm()) return;
    const ids = [...'012012'].map((i, n) => setTimeout(() => turn(Number(i)), 900 + n * 420));
    return () => ids.forEach(clearTimeout);
  }, []);

  return (
    <div className="num" aria-hidden="true">
      {[...'404'].map((n, i) => (
        <span key={i} style={{ clipPath: shapeVar(SHAPES[at[i]]), rotate: `${(at[i] - START[i]) * 10}deg` }} onPointerEnter={(e) => e.pointerType === 'mouse' && turn(i)} onPointerDown={(e) => e.pointerType !== 'mouse' && turn(i)}>
          <b style={{ rotate: `${(START[i] - at[i]) * 10}deg` }}>{n}</b>
        </span>
      ))}
    </div>
  );
}
