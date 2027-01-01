'use client';

import { useState } from 'react';
import type { SiteContent, WallPhoto } from '@/lib/content-types';
import { linkedPhoto, sitePhotos, wallItems, type SitePhoto, type WallSource } from '@/lib/portfolio';
import { ratioOf } from '@/lib/photo-rows';
import { FRAME } from '@/lib/hero-frames';
import { SymArrowForward, SymCheckCircle, SymPhotoLibrary, SymSelectAll, SymVisibility, SymVisibilityOff } from '@/components/m3/icons';
import { Both, Card, Dialog, Fields, Seg, Switch } from './form';
import { PhotoDialog, AddFromDrive, Sheet, ShotGrid, small, Tray, useBig } from './photos';
import { moved } from './useSortable';

const SOURCE: Record<WallSource | 'own', string> = {
  work: 'Selected work',
  series: 'Series',
  page: 'Services',
  hero: 'Slideshow',
  own: 'Only here',
};
/** Where the words of a photo are edited. */
const TAB = { work: 'work', series: 'work', page: 'services', hero: 'hero' } as const;
const TAB_NAME = { work: 'Selected work', services: 'Services', hero: 'Home' } as const;
type Place = keyof typeof TAB_NAME;

const nameOf = (w: { title: { es: string; en: string } }, none = 'No caption') => w.title.es || w.title.en || none;

/** The portfolio: the photos chosen for it, from the rest of the site or from Drive, in the order visitors see them. */
export function PortfolioPanel({ c, set, busy, onAdd, replacing, onReplace, onTab, toast }: { c: SiteContent; set: (fn: (d: SiteContent) => void) => void; busy?: string; /** choose on Drive */ onAdd: () => void; replacing?: string; /** `then` gets the address of the new photo */ onReplace: (src: string, then: (next: string) => void) => void; onTab: (tab: Place) => void; toast: (s: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const wall = wallItems(c);
  const lead = wall.find((w) => !w.off)?.img.src;
  const hidden = wall.filter((w) => w.off).length;
  const at = wall.findIndex((w) => w.img.src === open);
  const now = wall[at];
  const here = new Set(wall.map((w) => w.img.src));
  const rest = sitePhotos(c).filter((p) => !here.has(p.img.src));

  const show = (src: string, on: boolean) =>
    set((d) => {
      const w = d.portfolio.wall.find((x) => x.img.src === src);
      if (!w) return;
      if (on) delete w.off;
      else w.off = true;
    });
  /** Edits the open photo. If it was taken out of where it came from, it is the portfolio's own from now on. */
  const own = (fn: (w: WallPhoto) => void) =>
    set((d) => {
      const w = d.portfolio.wall[at];
      delete w.linked;
      fn(w);
    });
  const add = (photos: SitePhoto[]) => {
    set((d) => d.portfolio.wall.push(...photos.map(linkedPhoto)));
    toast(`${photos.length === 1 ? 'Photo' : `${photos.length} photos`} added at the end. Publish to put ${photos.length === 1 ? 'it' : 'them'} live`);
  };

  return (
    <>
      <Card title="Words over the first photo">
        <Fields>
          <Both label="Line under “Portafolio”" eg="Bodas, retratos y todo lo que cabe en una foto." v={c.portfolio.intro} on={(v) => set((d) => (d.portfolio.intro = v))} />
        </Fields>
      </Card>

      <Card
        className="ed-wall"
        title="Photos"
        hint={`${wall.length} photo${wall.length === 1 ? '' : 's'}${hidden ? `, ${hidden} hidden` : ''}. Only the ones you add here. Drag to order; on a phone, press and hold first. The first one opens the page.`}
        aside={
          <>
            <AddFromDrive className="m-btn tonal m-state" label="From the site" onClick={() => setChoosing(true)} />
            <AddFromDrive className="m-btn tonal m-state" label="From Drive" busy={busy} onClick={onAdd} />
          </>
        }
      >
        {wall.length ? (
          <ShotGrid
            label="Photos of the portfolio, in order"
            captions
            shots={wall.map((w) => ({ id: w.img.src, src: small(w.img), ratio: ratioOf(w.img), name: nameOf(w), note: SOURCE[w.source], badge: w.off ? 'Hidden' : w.img.src === lead ? 'Opens the page' : undefined, off: w.off }))}
            onMove={(from, to) => set((d) => (d.portfolio.wall = moved(d.portfolio.wall, from, to)))}
            onOpen={(i) => setOpen(wall[i].img.src)}
            tool={(s) => (
              <button type="button" className="ed-eye m-icon m-state" aria-pressed={!s.off} aria-label={`On the portfolio: ${s.name}`} title={s.off ? 'Hidden. Press to show it' : 'Shown. Press to hide it'} onClick={() => show(s.id, !!s.off)}>
                {s.off ? <SymVisibilityOff /> : <SymVisibility />}
              </button>
            )}
          />
        ) : (
          <div className="ed-none">
            <SymPhotoLibrary />
            <p className="t-body-l">No photos yet. Add some from the rest of the site or from Drive.</p>
          </div>
        )}
      </Card>

      {choosing && <SitePicker photos={rest} onPick={add} onDrive={onAdd} onClose={() => setChoosing(false)} />}

      {now && (
        <PhotoDialog
          title={now.source === 'own' ? 'Portfolio photo' : nameOf(now, 'Photo')}
          img={now.img}
          at={at}
          of={wall.length}
          onGo={(i) => setOpen(wall[i].img.src)}
          onClose={() => setOpen(null)}
          busy={replacing}
          // the other interface shows it whole, in its own shape
          onFocus={now.source === 'own' && !c.ui?.expressive ? (f) => own((w) => (w.img.focus = f)) : undefined}
          onReplace={now.source === 'own' ? () => onReplace(now.img.src, (next) => setOpen((o) => (o === now.img.src ? next : o))) : undefined}
          onRemove={() => (setOpen(null), set((d) => d.portfolio.wall.splice(at, 1)))}
          // beside Replace, on a phone there is only room for the word
          removeLabel={now.source === 'own' ? 'Remove' : 'Remove from portfolio'}
          frames={[
            { id: 'wide', name: 'Opening, computer', ratio: FRAME.wide },
            { id: 'tall', name: 'Opening, phone', ratio: FRAME.tall },
          ]}
        >
          {now.source === 'own' ? (
            <Fields>
              <Both label="Caption" eg="Fiesta en Suchitoto, 2026" v={now.title} on={(v) => own((w) => (w.caption = v))} />
            </Fields>
          ) : (
            <button type="button" className="ed-from m-state" onClick={() => now.source !== 'own' && onTab(TAB[now.source])}>
              <span className="grow">
                <b>Its words and framing are in {TAB_NAME[TAB[now.source]]}</b>
                <small>Removing it here leaves it there.</small>
              </span>
              <SymArrowForward />
            </button>
          )}
          <Fields>
            <Switch label="On the portfolio" on={!now.off} set={(on) => show(now.img.src, on)} />
            <Switch label="Opens the page" hint={now.img.src === lead ? 'To change it, move another photo to the first place.' : 'Moves it to the first place, behind the title.'} on={now.img.src === lead} disabled={now.img.src === lead || now.off} set={() => set((d) => (d.portfolio.wall = moved(d.portfolio.wall, at, 0)))} />
          </Fields>
        </PhotoDialog>
      )}
    </>
  );
}

/** The photos of the other parts of the site that aren't on the portfolio, to choose several. */
function SitePicker({ photos, onPick, onDrive, onClose }: { photos: SitePhoto[]; onPick: (photos: SitePhoto[]) => void; onDrive: () => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [place, setPlace] = useState<Place | 'all'>('all');
  const [big, sizeButton] = useBig();
  const places = (Object.keys(TAB_NAME) as Place[]).filter((k) => photos.some((p) => TAB[p.source] === k));
  const list = place === 'all' ? photos : photos.filter((p) => TAB[p.source] === place);
  const candidate = (p: SitePhoto) => ({ id: p.img.src, name: nameOf(p, SOURCE[p.source]), thumb: small(p.img), ratio: ratioOf(p.img) });
  const picked = chosen.flatMap((src) => photos.find((p) => p.img.src === src) ?? []);
  const toggle = (src: string) => setChosen((l) => (l.includes(src) ? l.filter((x) => x !== src) : [...l, src]));
  const left = list.filter((p) => !chosen.includes(p.img.src));
  return (
    <Dialog
      title="Photos from the site"
      size={photos.length ? 'tall list' : ''}
      dirty={picked.length > 0}
      onClose={onClose}
      foot={
        photos.length > 0 ? (
          <>
            <Tray photos={picked.map(candidate)} onDrop={toggle} />
            <button type="button" className="m-btn m-state" disabled={!picked.length} onClick={() => (onClose(), onPick(picked))}>
              {picked.length > 1 ? `Add ${picked.length} photos` : 'Add photo'}
            </button>
          </>
        ) : (
          <AddFromDrive className="m-btn m-state" onClick={() => (onClose(), onDrive())} />
        )
      }
    >
      {photos.length ? (
        <>
          <div className="s-tools">
            {places.length > 1 ? <Seg label="Where they are" value={place} onChange={setPlace} options={[{ id: 'all', name: 'All', n: photos.length }, ...places.map((k) => ({ id: k, name: k === 'hero' ? 'Slideshow' : TAB_NAME[k], n: photos.filter((p) => TAB[p.source] === k).length }))]} /> : <span className="t-body-m muted">{TAB_NAME[places[0]]}</span>}
            {list.length > 1 && (
              <button type="button" className="m-btn text m-state" disabled={!left.length} onClick={() => setChosen((l) => [...l, ...left.map((p) => p.img.src)])}>
                <SymSelectAll />
                Choose all {list.length}
              </button>
            )}
            {sizeButton}
          </div>
          <Sheet key={place} photos={list.map(candidate)} chosen={chosen} numbered onPick={toggle} big={big} />
        </>
      ) : (
        <div className="ed-none">
          <SymCheckCircle />
          <p className="t-body-l">Every photo of the selected work, the services and the slideshow is already on the portfolio. Look for hidden ones there, or add new ones from Drive.</p>
        </div>
      )}
    </Dialog>
  );
}
