'use client';

/* Photos in the Studio's forms: added, put in order, framed and chosen. They are seen whole and in rows that fill the width, like prints laid on a table. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Focus, Img } from '@/lib/content-types';
import { FRAME, heroFrames, type Shape } from '@/lib/hero-frames';
import { ratioOf } from '@/lib/photo-rows';
import { focusPosition, isMediaSrc, mediaUrl } from '@/lib/site-images';
import { SymAddPhotoAlternate, SymCheck, SymChevronLeft, SymChevronRight, SymClose, SymDelete, SymFirstPage, SymLastPage, SymPhotoSizeSelectLarge, SymPhotoSizeSelectSmall, SymSync } from '@/components/m3/icons';
import { Load } from '@/components/m3/Load';
import { Tip } from '@/components/m3/Tip';
import { Dialog, Seg } from './form';
import { useSortable, type Spot } from './useSortable';

export const small = (img: Img, width = 640) => (isMediaSrc(img.src) ? mediaUrl(img.src, width) : img.src);

/* ---- a photo in its row ------------------------------------------------------ */

/**
 * The place of one photo in a row: as wide as its shape asks for. When its
 * shape isn't known it is read from the photo itself as it arrives.
 */
export function Cell({ ratio, className = '', children }: { ratio?: number; className?: string; children: ReactNode }) {
  const [read, setRead] = useState<number>();
  const box = useRef<HTMLDivElement>(null);
  const take = (el: HTMLImageElement | null | undefined) => el?.naturalWidth && setRead(el.naturalWidth / el.naturalHeight);
  useEffect(() => {
    // one that was already in the cache doesn't tell that it has loaded
    if (!ratio) take(box.current?.querySelector('img'));
  }, [ratio]);
  return (
    <div ref={box} className={`cell ${className}`} style={{ '--r': Math.min(3, Math.max(0.5, ratio ?? read ?? 1.5)) } as CSSProperties} onLoadCapture={ratio ? undefined : (e) => take(e.target as HTMLImageElement)}>
      {children}
    </div>
  );
}

/** Each photo slides to its new place, and grows or shrinks to its new size, when the order changes. */
function useSlide(box: React.RefObject<HTMLElement | null>, order: string) {
  const was = useRef(new Map<string, [number, number, number]>());
  const read = useCallback((each?: (cell: HTMLElement, id: string, at: [number, number, number]) => void) => {
    const now = new Map<string, [number, number, number]>();
    box.current?.querySelectorAll<HTMLElement>('[data-oid]').forEach((el) => {
      const cell = el.parentElement!;
      const at: [number, number, number] = [cell.offsetLeft, cell.offsetTop, cell.offsetWidth];
      now.set(el.dataset.oid!, at);
      each?.(cell, el.dataset.oid!, at);
    });
    was.current = now;
  }, [box]);
  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    read((cell, id, at) => {
      const from = was.current.get(id);
      if (still || !from || !at[2] || from.every((n, i) => n === at[i])) return;
      cell.animate([{ transformOrigin: '0 0', transform: `translate(${from[0] - at[0]}px, ${from[1] - at[1]}px) scale(${from[2] / at[2]})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }, [read, order]);
  // when the page changes width, or a photo arrives, they are somewhere else without having been moved
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(() => read());
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [box, read]);
}

/* ---- adding ---------------------------------------------------------------- */

/** A frame of the sheet, or a button, that opens the library on Drive to choose photos. */
export const AddFromDrive = ({ label = 'Add from Drive', busy, onClick, className = 'shot add m-state' }: { label?: string; /** what it is doing, while it brings them */ busy?: string; onClick: () => void; className?: string }) => (
  <button type="button" className={className} disabled={!!busy} onClick={onClick}>
    {busy ? <Load size={24} /> : <SymAddPhotoAlternate />}
    <span>{busy || label}</span>
  </button>
);

/** The same frame for files of this device: press it, or drop them on it. */
export function AddPhotos({ label, busy, multiple = true, onFiles, className = 'shot add m-state' }: { label: string; /** what it is doing, while it uploads */ busy?: string; multiple?: boolean; onFiles: (files: File[]) => void; className?: string }) {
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
      {busy ? <Load size={24} /> : <SymAddPhotoAlternate />}
      <span>{busy || label}</span>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={!!busy}
        className="vh"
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
  ratio?: number;
  name: string;
  /** Said over the photo. */
  badge?: string;
  note?: string;
  /** Dimmed: it is there, and the site doesn't show it. */
  off?: boolean;
}

/**
 * Photos in order. Drag one to its place. A tap opens it when there is
 * something to open; if not, it picks it, and the buttons above move it.
 */
export function ShotGrid({ shots, onMove, onOpen, onRemove, add, tool, label, disabled, captions, first = 'To start' }: { shots: Shot[]; /** from one position to another */ onMove: (from: number, to: number) => void; onOpen?: (i: number) => void; onRemove?: (i: number) => void; add?: ReactNode; /** a button on each photo */ tool?: (s: Shot) => ReactNode; label: string; disabled?: boolean; captions?: boolean; /** what the button that moves one to the first place says */ first?: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const at = (id: string) => shots.findIndex((s) => s.id === id);
  const go = (id: string, to: number) => {
    const from = at(id);
    if (from >= 0 && to >= 0 && to < shots.length && from !== to) onMove(from, to);
  };
  const tap = (id: string) => (onOpen ? onOpen(at(id)) : setPicked((p) => (p === id ? null : id)));
  /** The place a photo let go there would take. */
  const landing = (id: string, spot: Spot) => {
    const from = at(id);
    const over = at(spot.over);
    if (from < 0 || over < 0) return from;
    const gap = over + (spot.after ? 1 : 0);
    return gap > from ? gap - 1 : gap;
  };
  const { held, spot, gridRef, ghostRef, tile } = useSortable({ disabled, onTap: tap, onDrop: (id, spot) => go(id, landing(id, spot)) });
  useSlide(gridRef, shots.map((s) => s.id).join('\n'));
  const n = picked ? at(picked) : -1;
  const now = shots[n];
  const ghost = held ? shots[at(held.id)] : null;
  // where it would stay as it is there is nothing to show
  const mark = held && spot && landing(held.id, spot) !== at(held.id) ? spot : null;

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
          <span className="t-body-m muted" aria-live="polite">
            {now ? (
              <>
                <b>{now.name}</b>, {n + 1} of {shots.length}
              </>
            ) : (
              `${shots.length} photo${shots.length === 1 ? '' : 's'}. Drag, or press one to move it with buttons.`
            )}
          </span>
          {now && (
            <span className="m-group">
              <button type="button" className="m-icon tonal m-state" aria-label={first} title={first} disabled={n <= 0} onClick={() => go(now.id, 0)}>
                <SymFirstPage />
              </button>
              <button type="button" className="m-icon tonal m-state" aria-label="Move earlier" title="Move earlier" disabled={n <= 0} onClick={() => go(now.id, n - 1)}>
                <SymChevronLeft />
              </button>
              <button type="button" className="m-icon tonal m-state" aria-label="Move later" title="Move later" disabled={n >= shots.length - 1} onClick={() => go(now.id, n + 1)}>
                <SymChevronRight />
              </button>
              <button type="button" className="m-icon tonal m-state" aria-label="To end" title="To end" disabled={n >= shots.length - 1} onClick={() => go(now.id, shots.length - 1)}>
                <SymLastPage />
              </button>
              {onRemove && (
                <button type="button" className="m-icon m-state" aria-label="Remove" title="Remove" onClick={() => (setPicked(null), onRemove(n))}>
                  <SymDelete />
                </button>
              )}
            </span>
          )}
        </div>
      )}
      <div className={`shots${captions ? ' named' : ''}${held ? ' dragging' : ''}`} ref={gridRef} role={onOpen ? 'group' : 'listbox'} aria-label={label}>
        {shots.map((s, i) => (
          <Cell key={s.id} ratio={s.ratio} className={`${s.off ? 'off' : ''}${mark?.over === s.id ? (mark.after ? ' land after' : ' land') : ''}`}>
            <div className="shot m-state" role={onOpen ? 'button' : 'option'} tabIndex={0} aria-selected={onOpen ? undefined : picked === s.id} aria-label={`${i + 1}. ${s.name}`} {...tile(s.id)} onKeyDown={(e) => onKey(e, s.id, i)}>
              <img src={s.src} alt="" loading="lazy" draggable={false} />
              <i>{i + 1}</i>
              {s.badge && <em>{s.badge}</em>}
            </div>
            {captions && (
              <span className="cname">
                <span>{s.name}</span>
                {s.note && <small>{s.note}</small>}
              </span>
            )}
            {tool?.(s)}
          </Cell>
        ))}
        {add && <Cell ratio={1}>{add}</Cell>}
      </div>
      {ghost && (
        <div className="oghost" ref={ghostRef} style={{ '--r': held!.ratio } as CSSProperties} aria-hidden="true">
          <img src={ghost.src} alt="" />
        </div>
      )}
    </>
  );
}

/* ---- framing ------------------------------------------------------------------- */

export interface CropFrame {
  id: string;
  /** Where the site cuts it like this. */
  name: string;
  /** Width by height of the hole it fills. */
  ratio: number;
  /** The result, when it is more than the photo alone, and its shape. */
  look?: ReactNode;
  shape?: number;
}

/** The part of a photo that a frame lets through, from 0 to 1, and which way it can move. */
function windowOf(img: Img, frame: number) {
  const f = img.focus ?? { x: 50, y: img.h > img.w ? 30 : 50 };
  const r = ratioOf(img);
  const w = Math.min(1, frame / r);
  const h = Math.min(1, r / frame);
  return { f, w, h, left: (f.x / 100) * (1 - w), top: (f.y / 100) * (1 - h), axis: w < 0.99 ? ('x' as const) : h < 0.99 ? ('y' as const) : null };
}

/**
 * The whole photo with the piece the site shows lit, and the rest in the dark.
 * Drag the lit piece, with the mouse or a finger, or move it with the arrows.
 * When several places cut it differently, each has its own frame and shows its
 * result; with only one, the lit piece is the result.
 */
export function CropStage({ img, frames, onFocus, busy, children }: { img: Img; frames: CropFrame[]; onFocus: (f: Focus) => void; busy?: boolean; /** what goes with the photo: its words, its series */ children?: ReactNode }) {
  const [id, setId] = useState(frames[0].id);
  const frame = frames.find((x) => x.id === id) ?? frames[0];
  const { f, w, h, left, top, axis } = windowOf(img, frame.ratio);
  const stage = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const [held, setHeld] = useState(false);
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  const size = axis === 'x' ? w : h;
  const put = (start: number) => axis && onFocus({ ...f, [axis]: clamp((start / (1 - size)) * 100) });
  const along = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return axis === 'x' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
  };
  const drop = () => ((grab.current = null), setHeld(false));
  return (
    <div className="crop">
      <div className="plate">
        <div
          ref={stage}
          className={`stage${held ? ' held' : ''}`}
          data-axis={axis ?? 'none'}
          style={{ '--r': ratioOf(img) } as CSSProperties}
          role="slider"
          tabIndex={0}
          aria-label={`What shows: ${frame.name}. Move it with the arrow keys`}
          aria-orientation={axis === 'y' ? 'vertical' : 'horizontal'}
          aria-valuenow={axis === 'y' ? f.y : f.x}
          onPointerDown={(e) => {
            if (e.button !== 0 || !axis || busy) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const at = along(e);
            const start = axis === 'x' ? left : top;
            // outside the lit piece, it comes to the finger
            const inside = at >= start && at <= start + size;
            grab.current = inside ? at - start : size / 2;
            setHeld(true);
            if (!inside) put(at - size / 2);
          }}
          onPointerMove={(e) => grab.current !== null && put(along(e) - grab.current)}
          onPointerUp={drop}
          onPointerCancel={drop}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -2, ArrowUp: -2, ArrowRight: 2, ArrowDown: 2 }[e.key];
            if (!step || !axis) return;
            e.preventDefault();
            onFocus({ ...f, [axis]: clamp(f[axis] + step) });
          }}
        >
          <img src={small(img, 1280)} alt="" draggable={false} style={busy ? { opacity: 0.3 } : undefined} />
          <span className="lit" style={{ left: `${left * 100}%`, top: `${top * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}>
            {axis && <i />}
          </span>
        </div>
        <p className="t-body-s">{axis ? `Drag ${axis === 'x' ? 'sideways' : 'up or down'} to choose what shows.` : 'Nothing is cut here: the photo shows whole.'}</p>
      </div>
      {(children || frames.length > 1) && (
        <div className="photowords">
          {children && <div className="words">{children}</div>}
          {frames.length > 1 && (
            <div className="cuts" style={{ '--n': frames.length, '--sum': frames.reduce((n, x) => n + 1 / (x.shape ?? x.ratio), 0) } as CSSProperties} role="group" aria-label="Where it is cut">
              {frames.map((x) => (
                <button key={x.id} type="button" className="cutpick m-state" style={{ '--r': x.shape ?? x.ratio } as CSSProperties} aria-pressed={x.id === frame.id} onClick={() => setId(x.id)}>
                  <span>{x.look ?? <Cut img={img} ratio={x.ratio} />}</span>
                  {x.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A photo filling a frame, cut just as the site cuts it. */
export const Cut = ({ img, ratio }: { img: Img; ratio?: number }) => <img className="cut" src={small(img)} alt="" style={{ objectPosition: focusPosition(img), aspectRatio: ratio }} />;

/** The hole a slide fills on the opening screen: all of it, or its part when it shares it. */
export function heroHole(photos: Img[], at: number, shape: Shape) {
  const part = heroFrames(photos.map(ratioOf), shape).flat().find((p) => p.item === at)?.part ?? 1;
  return FRAME[shape] * part;
}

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

/** A photo in the window that edits it: what shows of it, its words, replace it, take it out, go to the next one. */
export function PhotoDialog({ title, img, at, of, onGo, onFocus, onReplace, onRemove, removeLabel = 'Remove', busy, frames, more, onClose, children }: { title: string; /** it has a lot beside the photo: the window takes the whole screen */ more?: boolean; img: Img; at?: number; of?: number; onGo?: (i: number) => void; onFocus?: (f: Focus) => void; onReplace?: () => void; onRemove?: () => void; removeLabel?: string; busy?: string; /** the places that cut it */ frames: CropFrame[]; onClose: () => void; children?: React.ReactNode }) {
  // an upright photo has its words beside it; a wide one, under it. With a lot to fill in, or a low screen, only a very wide one goes on top
  const ratio = ratioOf(img);
  return (
    <Dialog
      title={title}
      size={`photo ${ratio < (more || window.innerHeight < 800 ? 1.8 : 1.15) ? 'beside' : 'over'}${more ? ' more' : ''}` as const}
      ratio={ratio}
      onClose={onClose}
      nav={
        onGo &&
        at !== undefined &&
        of !== undefined &&
        of > 1 && (
          <div className="turn">
            <button type="button" className="m-icon m-state" aria-label="Previous photo" disabled={at === 0} onClick={() => onGo(at - 1)}>
              <SymChevronLeft />
            </button>
            <span className="t-label-l">
              {at + 1} / {of}
            </span>
            <button type="button" className="m-icon m-state" aria-label="Next photo" disabled={at === of - 1} onClick={() => onGo(at + 1)}>
              <SymChevronRight />
            </button>
          </div>
        )
      }
      foot={
        <>
          <div className="s-acts">
            {onReplace && (
              <button type="button" className="m-btn tonal m-state" disabled={!!busy} onClick={onReplace}>
                <SymSync />
                {busy || 'Replace'}
              </button>
            )}
            {onRemove && (
              <button type="button" className="m-btn text m-state" onClick={onRemove}>
                <SymDelete />
                {removeLabel}
              </button>
            )}
          </div>
          <button type="button" className="m-btn m-state" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {/* a new photo starts again from its first frame */}
      {onFocus ? (
        <CropStage key={at} img={img} frames={frames} onFocus={onFocus} busy={!!busy}>
          {children}
        </CropStage>
      ) : (
        <div className="crop">
          <div className="plate">
            <img className="whole" src={small(img, 1280)} alt="" />
          </div>
          <div className="photowords">
            <div className="words">{children}</div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

/* ---- choosing one of many --------------------------------------------------------- */

const PAGE = 60;
/** Up to here they are shown larger, so they fill their window. */
const FEW = 12;

export interface Candidate {
  id: string;
  name: string;
  thumb: string;
  chapter: string;
  ratio?: number;
}

/** Photos to choose from, in rows. The mark says it is chosen, with its number when there are several. */
export function Sheet({ photos, chosen, onPick, onUse, numbered, big, keeping }: { /** all start chosen: what stands out is the ones taken out */ keeping?: boolean; photos: Omit<Candidate, 'chapter'>[]; chosen: string[]; onPick: (id: string) => void; /** pressed twice */ onUse?: (id: string) => void; numbered?: boolean; big?: boolean }) {
  const [shown, end] = useMore(photos.length);
  const place = new Map(chosen.map((id, i) => [id, i]));
  return (
    <>
      <div className={`shots pickable${big ? ' big' : photos.length <= FEW ? ' few' : ''}${keeping ? ' keeping' : ''}`}>
        {photos.slice(0, shown).map((p) => {
          const n = place.get(p.id) ?? -1;
          return (
            <Cell key={p.id} ratio={p.ratio}>
              <button type="button" className="shot m-state" aria-pressed={n >= 0} aria-label={p.name} title={p.name} onClick={() => onPick(p.id)} onDoubleClick={onUse && (() => onUse(p.id))}>
                <img src={p.thumb} alt="" loading="lazy" />
                {n >= 0 ? <i>{numbered ? n + 1 : <SymCheck />}</i> : keeping && <i />}
              </button>
            </Cell>
          );
        })}
      </div>
      <div ref={end} />
    </>
  );
}

/** Small photos to see many, or large ones to compare. It is remembered on this device. */
export function useBig() {
  const [big, setBig] = useState(false);
  useEffect(() => {
    try {
      setBig(localStorage.getItem('studio.bigPhotos') === '1');
    } catch {}
  }, []);
  const set = (v: boolean) => {
    setBig(v);
    try {
      localStorage.setItem('studio.bigPhotos', v ? '1' : '0');
    } catch {}
  };
  const button = (
    <button type="button" className="m-icon tonal m-state s-size" aria-label={big ? 'Smaller photos' : 'Larger photos'} data-tip="" onClick={() => set(!big)}>
      {big ? <SymPhotoSizeSelectSmall /> : <SymPhotoSizeSelectLarge />}
      <Tip at="below">{big ? 'Smaller photos' : 'Larger photos'}</Tip>
    </button>
  );
  return [big, button] as const;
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

/** What is chosen so far, at the foot of the window. With `onDrop`, pressing one takes it out. */
export const Tray = ({ photos, onDrop }: { photos: { id: string; name: string; thumb: string }[]; onDrop?: (id: string) => void }) => (
  <div className="tray" aria-live="polite">
    {!photos.length && <span className="t-body-m muted">Nothing chosen yet</span>}
    {photos.map((p) =>
      onDrop ? (
        <button key={p.id} type="button" title={`Take out ${p.name}`} aria-label={`Take out ${p.name}`} onClick={() => onDrop(p.id)}>
          <img src={p.thumb} alt="" />
          <SymClose />
        </button>
      ) : (
        <span key={p.id} className="t-body-m">
          <img src={p.thumb} alt="" />
          {p.name}
        </span>
      ),
    )}
  </div>
);

/** Every photo of an album, by chapter, to choose one. */
export function PhotoChooser({ title, photos, value, onPick, onClose }: { title: string; photos: Candidate[]; value: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const [now, setNow] = useState(value);
  const [chapter, setChapter] = useState('*');
  const chapters = [...new Set(photos.map((p) => p.chapter))];
  const list = chapter === '*' ? photos : photos.filter((p) => p.chapter === chapter);
  const chosen = photos.find((p) => p.id === now);
  const [big, sizeButton] = useBig();
  const use = (id: string) => (onPick(id), onClose());

  return (
    <Dialog
      title={title}
      size="tall list"
      onClose={onClose}
      foot={
        <>
          <Tray photos={chosen ? [chosen] : []} />
          <div className="s-acts">
            <button type="button" className="m-btn text m-state" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="m-btn m-state" disabled={!now} onClick={() => now && use(now)}>
              Use this photo
            </button>
          </div>
        </>
      }
    >
      <div className="s-tools">
        {chapters.length > 1 ? <Seg label="Chapter" value={chapter} onChange={setChapter} options={[{ id: '*', name: 'All', n: photos.length }, ...chapters.map((c) => ({ id: c, name: c || 'Loose photos', n: photos.filter((p) => p.chapter === c).length }))]} /> : <span className="t-body-m muted">{photos.length} photos</span>}
        {sizeButton}
      </div>
      <Sheet key={chapter} photos={list} chosen={now ? [now] : []} onPick={setNow} onUse={use} big={big} />
    </Dialog>
  );
}
