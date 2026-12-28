'use client';

/* Photos in the Studio's forms: added, put in order, framed and chosen. They are always seen whole, like the frames of a contact sheet. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Focus, Img } from '@/lib/content-types';
import { heroFrames, type Shape } from '@/lib/hero-frames';
import { ratioOf } from '@/lib/photo-rows';
import { focusPosition, isMediaSrc, mediaUrl } from '@/lib/site-images';
import { IconClose, IconLeft, IconRight } from '@/components/icons';
import { Dialog, Plus, Seg } from './form';
import { useSortable } from './useSortable';

export const small = (img: Img, width = 640) => (isMediaSrc(img.src) ? mediaUrl(img.src, width) : img.src);

/* ---- adding ---------------------------------------------------------------- */

/** A frame of the sheet, or a button, that opens the library on Drive to choose photos. */
export const AddFromDrive = ({ label = 'Add from Drive', busy, onClick, className = 'shot add' }: { label?: string; /** what it is doing, while it brings them */ busy?: string; onClick: () => void; className?: string }) => (
  <button type="button" className={className} disabled={!!busy} onClick={onClick}>
    {!busy && <Plus />}
    <span>{busy || label}</span>
  </button>
);

/** The same frame for files of this device: press it, or drop them on it. */
export function AddPhotos({ label, busy, multiple = true, onFiles, className = 'shot add' }: { label: string; /** what it is doing, while it uploads */ busy?: string; multiple?: boolean; onFiles: (files: File[]) => void; className?: string }) {
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <label
      className={`${className}${over ? ' over' : ''}`}
      aria-disabled={!!busy || undefined}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!busy) take(e.dataTransfer.files);
      }}
    >
      {!busy && <Plus />}
      <span>{busy || label}</span>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={!!busy}
        className="sr"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}

/* ---- the sheet: seeing and ordering ------------------------------------------ */

export interface Shot {
  id: string;
  src: string;
  name: string;
  /** Said over the photo. */
  badge?: string;
  note?: string;
}

/**
 * Photos in order. Drag one to its place. A tap opens it when there is
 * something to open; if not, it picks it, and the buttons above move it.
 */
export function ShotGrid({ shots, onMove, onOpen, onRemove, add, label, disabled, captions }: { shots: Shot[]; /** from one position to another */ onMove: (from: number, to: number) => void; onOpen?: (i: number) => void; onRemove?: (i: number) => void; add?: ReactNode; label: string; disabled?: boolean; captions?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const at = (id: string) => shots.findIndex((s) => s.id === id);
  const go = (id: string, to: number) => {
    const from = at(id);
    if (from >= 0 && to >= 0 && to < shots.length && from !== to) onMove(from, to);
  };
  const tap = (id: string) => (onOpen ? onOpen(at(id)) : setPicked((p) => (p === id ? null : id)));
  const { dragId, gridRef, ghostRef, tile } = useSortable({ disabled, onTap: tap, onMove: (id, over) => (setPicked(onOpen ? null : id), go(id, at(over))) });
  const n = picked ? at(picked) : -1;
  const now = shots[n];
  const ghost = dragId ? shots[at(dragId)] : null;

  const onKey = (e: React.KeyboardEvent, id: string, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      tap(id);
    } else if (picked === id && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      go(id, { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: shots.length - 1 }[e.key]!);
      requestAnimationFrame(() => gridRef.current?.querySelector<HTMLElement>(`[data-oid="${CSS.escape(id)}"]`)?.focus());
    } else if (e.key === 'Escape' && picked) setPicked(null);
  };

  return (
    <>
      {!onOpen && shots.length > 0 && (
        <div className="otools">
          <span className="small" aria-live="polite">
            {now ? (
              <>
                <b>{now.name}</b>, {n + 1} of {shots.length}
              </>
            ) : (
              `${shots.length} photo${shots.length === 1 ? '' : 's'}. Press one to move it with buttons.`
            )}
          </span>
          {now && (
            <span className="acts">
              <button type="button" className="copy" disabled={n <= 0} onClick={() => go(now.id, 0)}>
                To start
              </button>
              <button type="button" className="ib" aria-label="Move earlier" disabled={n <= 0} onClick={() => go(now.id, n - 1)}>
                <IconLeft />
              </button>
              <button type="button" className="ib" aria-label="Move later" disabled={n >= shots.length - 1} onClick={() => go(now.id, n + 1)}>
                <IconRight />
              </button>
              <button type="button" className="copy" disabled={n >= shots.length - 1} onClick={() => go(now.id, shots.length - 1)}>
                To end
              </button>
              {onRemove && (
                <button type="button" className="copy" onClick={() => (setPicked(null), onRemove(n))}>
                  <IconClose />
                  Remove
                </button>
              )}
            </span>
          )}
        </div>
      )}
      <div className={`shots${dragId ? ' dragging' : ''}`} ref={gridRef} role={onOpen ? 'group' : 'listbox'} aria-label={label}>
        {shots.map((s, i) => (
          <div key={s.id} className="cell">
            <div className="shot" role={onOpen ? 'button' : 'option'} tabIndex={0} aria-selected={onOpen ? undefined : picked === s.id} aria-label={`${i + 1}. ${s.name}`} {...tile(s.id)} onKeyDown={(e) => onKey(e, s.id, i)}>
              <img src={s.src} alt="" loading="lazy" draggable={false} />
              <i>{i + 1}</i>
              {s.badge && <em>{s.badge}</em>}
            </div>
            {captions && (
              <span className="cname">
                {s.name}
                {s.note && <small>{s.note}</small>}
              </span>
            )}
          </div>
        ))}
        {add && <div className="cell">{add}</div>}
      </div>
      {ghost && (
        <div className="oghost" ref={ghostRef} aria-hidden="true">
          <img src={ghost.src} alt="" />
        </div>
      )}
    </>
  );
}

/* ---- framing ------------------------------------------------------------------- */

/** The whole photo with the point that must stay in view. Press or drag to move it; the arrows move it too. */
export function FocusStage({ img, onFocus, busy }: { img: Img; onFocus: (f: Focus) => void; busy?: boolean }) {
  const f = img.focus ?? { x: 50, y: img.h > img.w ? 30 : 50 };
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  const at = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onFocus({ x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) });
  };
  return (
    <div
      className="stage"
      style={{ '--r': ratioOf(img) } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label="What stays in view. Move it with the arrow keys"
      aria-valuenow={f.x}
      aria-valuetext={`${f.x}% from the left, ${f.y}% from the top`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && at(e)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
        if (!step) return;
        e.preventDefault();
        onFocus({ x: clamp(f.x + step[0]), y: clamp(f.y + step[1]) });
      }}
    >
      <img src={small(img, 1280)} alt="" draggable={false} style={busy ? { opacity: 0.3 } : undefined} />
      <span className="dot" style={{ left: `${f.x}%`, top: `${f.y}%` }} />
    </div>
  );
}

/** A photo filling a frame, cut just as the site cuts it. */
export const Cut = ({ img, ratio }: { img: Img; ratio?: number }) => <img className="cut" src={small(img)} alt="" style={{ objectPosition: focusPosition(img), aspectRatio: ratio }} />;

/** One moment of the opening slideshow: the photo alone, or with the ones that share the screen with it. */
export function HeroScreen({ photos, at, shape, children }: { photos: Img[]; at: number; shape: Shape; children?: ReactNode }) {
  const frames = heroFrames(photos.map(ratioOf), shape);
  const panels = frames.find((f) => f.some((p) => p.item === at)) ?? frames[0] ?? [];
  return (
    <div className={`screen ${shape}`}>
      <div className="panels">
        {panels.map((p) => (
          <div key={p.item} style={{ flexGrow: p.part }}>
            <Cut img={photos[p.item]} />
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}

/* ---- choosing one of many --------------------------------------------------------- */

const PAGE = 60;

export interface Candidate {
  id: string;
  name: string;
  thumb: string;
  chapter: string;
}

/** How many of a long list are drawn: more as its end, marked with the ref, comes near. */
export function useMore(total: number, start: unknown = '') {
  const [shown, setShown] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => setShown(PAGE), [start]);
  useEffect(() => {
    const el = end.current;
    if (!el || shown >= total) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setShown((n) => n + PAGE), { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, total]);
  return [shown, end] as const;
}

/** Every photo of an album, by chapter, to choose one. */
export function PhotoChooser({ title, photos, value, onPick, onClose }: { title: string; photos: Candidate[]; value: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const [now, setNow] = useState(value);
  const [chapter, setChapter] = useState('*');
  const chapters = [...new Set(photos.map((p) => p.chapter))];
  const list = chapter === '*' ? photos : photos.filter((p) => p.chapter === chapter);
  const chosen = photos.find((p) => p.id === now);
  const [shown, more] = useMore(list.length, chapter);
  const use = (id: string) => (onPick(id), onClose());

  return (
    <Dialog
      title={title}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <span className="small">{chosen ? chosen.name : 'Nothing chosen yet'}</span>
          <div className="acts">
            <button type="button" className="pill quiet" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="pill solid" disabled={!now} onClick={() => now && use(now)}>
              Use this photo
            </button>
          </div>
        </>
      }
    >
      {chapters.length > 1 && <Seg label="Chapter" value={chapter} onChange={setChapter} options={[{ id: '*', name: 'All', n: photos.length }, ...chapters.map((c) => ({ id: c, name: c || 'Loose photos', n: photos.filter((p) => p.chapter === c).length }))]} />}
      <div className="shots">
        {list.slice(0, shown).map((p) => (
          <div key={p.id} className="cell">
            <button type="button" className="shot" aria-pressed={now === p.id} aria-label={p.name} title={p.name} onClick={() => setNow(p.id)} onDoubleClick={() => use(p.id)}>
              <img src={p.thumb} alt="" loading="lazy" />
            </button>
          </div>
        ))}
      </div>
      <div ref={more} />
    </Dialog>
  );
}
