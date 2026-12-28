'use client';

import { useId, useMemo, useRef, useState, useTransition } from 'react';
import { copyDrivePhoto, saveSite, uploadImage } from '@/app/studio/actions';
import { slugify, type Focus, type Img, type Piece, type SiteContent } from '@/lib/content-types';
import { followType, type Category } from '@/lib/categories';
import type { CoverageId } from '@/lib/coverage';
import { ratioOf } from '@/lib/photo-rows';
import { IconLeft, IconRight } from '@/components/icons';
import { Both, Card, Dialog, Fields, Text } from './form';
import { AddFromDrive, AddPhotos, Cut, FocusStage, HeroScreen, ShotGrid, small } from './photos';
import { DrivePicker } from './DrivePicker';
import type { DrivePhoto } from './FolderBrowser';
import { PortfolioPanel } from './PortfolioPanel';
import { ServicesPanel } from './ServicesPanel';
import { SaveBar } from './SaveBar';
import { SitePreview } from './SitePreview';
import { useToast } from './Toast';
import { moved } from './useSortable';

const TABS = [
  ['hero', 'Home'],
  ['work', 'Selected work'],
  ['services', 'Services'],
  ['portfolio', 'Portfolio'],
  ['about', 'About'],
  ['contact', 'Contact'],
] as const;
export type Tab = (typeof TABS)[number][0];

/** How many pieces the home page shows. */
const ON_HOME = 5;
const EMPTY = { es: '', en: '' };
const slideImgs = (d: SiteContent) => d.hero.slides.map((x) => x.img);
const pieceImgs = (d: SiteContent) => d.work.pieces.map((x) => x.img);
const ownImgs = (d: SiteContent) => d.portfolio.photos.map((x) => x.img);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** A photo in the window that edits it: replace it, take it out, go to the next one. */
export function PhotoDialog({ title, img, at, of, onGo, onFocus, onReplace, onRemove, removeLabel = 'Remove', busy, frames, onClose, children }: { title: string; img: Img; at?: number; of?: number; onGo?: (i: number) => void; onFocus?: (f: Focus) => void; onReplace?: () => void; onRemove?: () => void; removeLabel?: string; busy?: string; /** how the site cuts it */ frames?: React.ReactNode; onClose: () => void; children?: React.ReactNode }) {
  return (
    <Dialog
      title={title}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <div className="acts">
            {onReplace && <AddFromDrive className="pill" label="Replace from Drive" busy={busy} onClick={onReplace} />}
            {onRemove && (
              <button type="button" className="pill quiet" onClick={onRemove}>
                {removeLabel}
              </button>
            )}
          </div>
          <div className="acts">
            {onGo && at !== undefined && of !== undefined && of > 1 && (
              <>
                <button type="button" className="ib" aria-label="Previous photo" disabled={at === 0} onClick={() => onGo(at - 1)}>
                  <IconLeft />
                </button>
                <span className="small t">
                  {at + 1} of {of}
                </span>
                <button type="button" className="ib" aria-label="Next photo" disabled={at === of - 1} onClick={() => onGo(at + 1)}>
                  <IconRight />
                </button>
              </>
            )}
            <button type="button" className="pill solid" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      }
    >
      <div className="framing">
        <div className="stack">
          {onFocus ? <FocusStage img={img} onFocus={onFocus} busy={!!busy} /> : <img className="whole" src={small(img, 1280)} alt="" />}
          {onFocus && <p className="small">Press the face or the subject: that point always stays in view.</p>}
        </div>
        {frames && <div className="cuts">{frames}</div>}
      </div>
      {children}
    </Dialog>
  );
}

/** A frame with its name, inside the window of a photo. */
export const Frame = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <figure>
    {children}
    <figcaption>{name}</figcaption>
  </figure>
);

export function SiteEditor({ initial, categories, initialTab }: { initial: SiteContent; categories: Category[]; initialTab?: string }) {
  const [saved, setSaved] = useState(() => clone(initial));
  const [c, setC] = useState(() => clone(initial));
  const [tab, setTab] = useState<Tab>(() => (TABS.some(([k]) => k === initialTab) ? (initialTab as Tab) : 'hero'));
  const [toast, Toast] = useToast();
  const listId = useId();
  const [pending, start] = useTransition();
  /** What is on its way, and how far it is. */
  const [up, setUp] = useState<{ key: string; text: string } | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  /** The services page in the preview. */
  const [cov, setCov] = useState<CoverageId>('bodas');
  const dirty = useMemo(() => JSON.stringify(c) !== JSON.stringify(saved), [c, saved]);

  const set = (fn: (d: SiteContent) => void) =>
    setC((prev) => {
      const d = clone(prev);
      fn(d);
      return d;
    });

  const busy = (key: string) => (up?.key === key ? up.text : undefined);
  const latest = useRef(c);
  latest.current = c;
  /** The window that chooses photos on Drive, and what is done with them. */
  const [picker, setPicker] = useState<{ multiple: boolean; onPick: (photos: DrivePhoto[]) => void } | null>(null);
  /** Choose on Drive and copy to the site, one after another; each one shows as soon as it is ready. `list`: where it goes, so no photo is there twice. */
  const fromDrive = (key: string, multiple: boolean, list: (d: SiteContent) => Img[], apply: (img: Img) => void) => {
    if (up) return toast('Wait for the photos that are on their way');
    setPicker({
      multiple,
      onPick: async (photos) => {
        setError('');
        const here = new Set(list(latest.current).map((x) => x.src));
        let done = 0;
        let twice = 0;
        let wrong = '';
        for (const [i, photo] of photos.entries()) {
          setUp({ key, text: photos.length > 1 ? `Copying ${i + 1} of ${photos.length}…` : 'Copying…' });
          const r = await copyDrivePhoto(photo.id).catch(() => ({ ok: false as const, error: 'the connection was cut off' }));
          if (!r.ok) wrong = `${photo.name}: ${r.error}`;
          else if (here.has(r.img.src)) twice++;
          else {
            here.add(r.img.src);
            apply(r.img);
            done++;
          }
        }
        setUp(null);
        if (wrong) setError(wrong);
        const again = twice ? `${twice === 1 ? 'One photo was' : `${twice} photos were`} already here` : '';
        if (done) toast(`${done === 1 ? 'Photo' : `${done} photos`} ready${again && `. ${again}`}. Publish to put ${done === 1 ? 'it' : 'them'} live`);
        else if (again || wrong) toast(again || 'The photo could not be copied');
      },
    });
  };
  /** The portrait comes from this device. */
  const upload = async ([file]: File[]) => {
    if (up) return toast('Wait for the photos that are on their way');
    setError('');
    setUp({ key: 'portrait', text: 'Uploading…' });
    const fd = new FormData();
    fd.set('file', file);
    const r = await uploadImage(fd).catch(() => ({ ok: false as const, error: 'the upload was cut off' }));
    setUp(null);
    if (!r.ok) return setError(`${file.name}: ${r.error}`);
    set((d) => (d.about.portrait = r.img));
    toast('Photo uploaded. Publish to put it live');
  };

  const publish = () =>
    start(async () => {
      setError('');
      const r = await saveSite(c);
      if (!r.ok) return setError(r.error);
      // the server fills in the addresses of the series
      const next = r.content ?? c;
      setSaved(clone(next));
      setC(clone(next));
      toast('Published. The site is updated');
    });

  const go = (t: Tab) => (setTab(t), setOpen(null));
  const slides = c.hero.slides;
  const pieces = c.work.pieces;
  const s = tab === 'hero' && open !== null ? slides[open] : undefined;
  const w = tab === 'work' && open !== null ? pieces[open] : undefined;
  const portrait = c.about.portrait;

  return (
    <>
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" className={`tab lamp${tab === k ? ' on' : ''}`} aria-pressed={tab === k} onClick={() => go(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="cols">
        <div className="cards">
          {error && !dirty && (
            <p className="err" role="alert">
              {error}
            </p>
          )}

          {tab === 'hero' && (
            <>
              <Card title="Words over the photos">
                <Both label="Title" v={c.hero.title} on={(v) => set((d) => (d.hero.title = v))} />
                <Both label="Line under the title" area v={c.hero.line} on={(v) => set((d) => (d.hero.line = v))} />
              </Card>
              <Card title="Slideshow" hint="Drag to change the order. Press a photo to frame it, caption it or replace it.">
                <ShotGrid
                  label="Slides, in order"
                  captions
                  shots={slides.map((x) => ({ id: x.img.src, src: small(x.img), name: x.caption.es || x.caption.en || 'No caption' }))}
                  onMove={(from, to) => (set((d) => (d.hero.slides = moved(d.hero.slides, from, to))), setSlide(to))}
                  onOpen={(i) => (setOpen(i), setSlide(i))}
                  add={<AddFromDrive busy={busy('hero')} onClick={() => fromDrive('hero', true, slideImgs, (img) => set((d) => d.hero.slides.push({ img, caption: { ...EMPTY } })))} />}
                />
                <p className="small">Photos always fill the screen. On a computer the upright ones share it side by side; on a phone the wide ones go one above the other.</p>
              </Card>
            </>
          )}

          {tab === 'work' && (
            <>
              <Card title="Words beside the heading">
                <Both label="Line on the home page" v={c.work.intro} on={(v) => set((d) => (d.work.intro = v))} />
              </Card>
              <Card title="Pieces" hint={`The first ${ON_HOME} show on the home page. Every piece, with its series, is also on the portfolio. Drag to change the order; press one to edit it.`}>
                <ShotGrid
                  label="Pieces, in order"
                  captions
                  shots={pieces.map((x, i) => ({
                    id: x.img.src,
                    src: small(x.img),
                    name: x.title.es || x.title.en || 'Untitled',
                    note: x.photos?.length ? `${x.photos.length} photos in its series` : x.meta.es || x.meta.en,
                    badge: i < ON_HOME ? 'Home' : undefined,
                  }))}
                  onMove={(from, to) => set((d) => (d.work.pieces = moved(d.work.pieces, from, to)))}
                  onOpen={setOpen}
                  add={<AddFromDrive busy={busy('work')} onClick={() => fromDrive('work', true, pieceImgs, (img) => set((d) => d.work.pieces.push({ img, title: { ...EMPTY }, meta: { ...EMPTY } })))} />}
                />
              </Card>
            </>
          )}

          {tab === 'services' && (
            <ServicesPanel
              c={c}
              set={set}
              busy={busy}
              onLook={setCov}
              onAdd={(id) => fromDrive(`services-${id}`, true, (d) => d.services[id], (img) => set((d) => d.services[id].push(img)))}
              onReplace={(id, src, then) =>
                fromDrive('replace', false, (d) => d.services[id], (img) => {
                  set((d) => {
                    d.services[id] = d.services[id].map((x) => (x.src === src ? img : x));
                    d.portfolio.hidden = d.portfolio.hidden.map((x) => (x === src ? img.src : x));
                    if (d.portfolio.lead === src) d.portfolio.lead = img.src;
                  });
                  then(img.src);
                })
              }
            />
          )}

          {tab === 'portfolio' && (
            <PortfolioPanel
              c={c}
              set={set}
              busy={busy('portfolio')}
              onTab={go}
              onAdd={() => fromDrive('portfolio', true, ownImgs, (img) => set((d) => d.portfolio.photos.push({ img, caption: { ...EMPTY } })))}
              replacing={busy('replace')}
              onReplace={(src, then) =>
                fromDrive('replace', false, ownImgs, (img) => {
                  set((d) => {
                    const o = d.portfolio.photos.find((x) => x.img.src === src);
                    if (o) o.img = img;
                    d.portfolio.hidden = d.portfolio.hidden.map((x) => (x === src ? img.src : x));
                    if (d.portfolio.lead === src) d.portfolio.lead = img.src;
                  });
                  then(img.src);
                })
              }
            />
          )}

          {tab === 'about' && (
            <>
              <Card title="Your portrait" hint={portrait ? 'Press your face in the photo, so it stays in view.' : 'Any proportion works.'}>
                {portrait ? (
                  <>
                    <div className="framing">
                      <FocusStage img={portrait} busy={!!busy('portrait')} onFocus={(f) => set((d) => d.about.portrait && (d.about.portrait.focus = f))} />
                      <div className="cuts">
                        <Frame name="On the site">
                          <Cut img={portrait} ratio={0.8} />
                        </Frame>
                      </div>
                    </div>
                    <div className="acts">
                      <AddPhotos className="pill" multiple={false} label="Replace photo" busy={busy('portrait')} onFiles={upload} />
                      <button type="button" className="pill quiet" onClick={() => set((d) => (d.about.portrait = null))}>
                        Remove
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="shots">
                    <AddPhotos multiple={false} label="Add your photo" busy={busy('portrait')} onFiles={upload} />
                  </div>
                )}
              </Card>
              <Card title="Your words">
                <Both label="Title" v={c.about.title} on={(v) => set((d) => (d.about.title = v))} />
                <Both label="First paragraph" hint="Also on the home page." area v={c.about.p1} on={(v) => set((d) => (d.about.p1 = v))} />
                <Both label="Second paragraph" hint="Only on the About page." area v={c.about.p2} on={(v) => set((d) => (d.about.p2 = v))} />
              </Card>
            </>
          )}

          {tab === 'contact' && (
            <Card title="Contact" hint="At the foot of every page.">
              <Both label="Heading" v={c.contact.heading} on={(v) => set((d) => (d.contact.heading = v))} />
              <Fields>
                <Text label="Phone and WhatsApp" type="tel" value={c.contact.phone} hint="The Contact button writes to this number." onChange={(v) => set((d) => (d.contact.phone = v))} />
                <Text label="Email" type="email" value={c.contact.email} onChange={(v) => set((d) => (d.contact.email = v))} />
                <Text label="Instagram" value={c.contact.instagram} hint="With or without the @." onChange={(v) => set((d) => (d.contact.instagram = v))} />
                <Text label="Based in" value={c.contact.location} onChange={(v) => set((d) => (d.contact.location = v))} />
              </Fields>
            </Card>
          )}
        </div>
        <SitePreview c={c} tab={tab} cov={cov} onCov={setCov} slide={slide} onSlide={setSlide} />
      </div>

      {s && open !== null && (
        <PhotoDialog
          title="Slide"
          img={s.img}
          at={open}
          of={slides.length}
          onGo={(i) => (setOpen(i), setSlide(i))}
          busy={busy('replace')}
          onClose={() => setOpen(null)}
          onFocus={(f) => set((d) => (d.hero.slides[open].img.focus = f))}
          onReplace={() => fromDrive('replace', false, slideImgs, (img) => set((d) => { const x = d.hero.slides.find((y) => y.img.src === s.img.src); if (x) x.img = img; }))}
          onRemove={slides.length > 1 ? () => (set((d) => d.hero.slides.splice(open, 1)), setOpen(null), setSlide(0)) : undefined}
          frames={
            <>
              <Frame name="Computer">
                <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="wide" />
              </Frame>
              <Frame name="Phone">
                <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="tall" />
              </Frame>
            </>
          }
        >
          <Both label="Caption" v={s.caption} on={(v) => set((d) => (d.hero.slides[open].caption = v))} />
        </PhotoDialog>
      )}

      {w && open !== null && (
        <PhotoDialog
          title="Piece"
          img={w.img}
          at={open}
          of={pieces.length}
          onGo={setOpen}
          busy={busy('replace')}
          onClose={() => setOpen(null)}
          onFocus={(f) => set((d) => (d.work.pieces[open].img.focus = f))}
          onReplace={() => fromDrive('replace', false, pieceImgs, (img) => set((d) => { const x = d.work.pieces.find((y) => y.img.src === w.img.src); if (x) x.img = img; }))}
          onRemove={pieces.length > 1 ? () => (set((d) => d.work.pieces.splice(open, 1)), setOpen(null)) : undefined}
          removeLabel={w.photos?.length ? 'Remove with its series' : 'Remove'}
          frames={
            <Frame name="When it is cut">
              <Cut img={w.img} ratio={ratioOf(w.img) >= 1 ? 1 : 1.2} />
            </Frame>
          }
        >
          <Both label="Title" v={w.title} on={(v) => set((d) => (d.work.pieces[open].title = v))} />
          <Both
            label="Type and year"
            hint="Choose the type in Spanish and the English fills in by itself. You can still change it."
            v={w.meta}
            list={listId}
            on={(v) => set((d) => (d.work.pieces[open].meta = v.es === w.meta.es ? v : { es: v.es, en: followType(w.meta, v.es, categories) }))}
          />
          <SeriesFields
            key={w.img.src}
            piece={w}
            busy={busy(`series-${w.img.src}`)}
            onChange={(fn) => set((d) => fn(d.work.pieces[open]))}
            onAdd={() => fromDrive(`series-${w.img.src}`, true, (d) => d.work.pieces.find((y) => y.img.src === w.img.src)?.photos ?? [], (img) => set((d) => { const x = d.work.pieces.find((y) => y.img.src === w.img.src); if (x) x.photos = [...(x.photos ?? []), img]; }))}
          />
        </PhotoDialog>
      )}

      {picker && <DrivePicker {...picker} onClose={() => setPicker(null)} />}

      <SaveBar
        error={error}
        dirty={dirty}
        pending={pending}
        canSave={!up}
        onSave={publish}
        onDiscard={() => (setC(clone(saved)), setOpen(null), setSlide(0), setError(''), toast('Changes discarded'))}
        label="Publish"
        note={up?.text ?? 'Not on the site yet'}
      />
      {(['es', 'en'] as const).map((lang) => (
        <datalist key={lang} id={`${listId}-${lang}`}>
          {categories.map((cat) => (
            <option key={cat.id} value={lang === 'en' ? cat.en || cat.es : cat.es} />
          ))}
        </datalist>
      ))}
      {Toast}
    </>
  );
}

/** The page of a piece: its photos, address and line. Without photos the piece stays a picture that doesn't open. */
function SeriesFields({ piece, busy, onChange, onAdd }: { piece: Piece; busy?: string; onChange: (fn: (p: Piece) => void) => void; onAdd: () => void }) {
  const photos = piece.photos ?? [];
  const auto = slugify(piece.title.es || piece.title.en);
  return (
    <section className="group">
      <h3>Its series</h3>
      <p className="small">{photos.length ? 'The piece opens a page with these photos, in this order.' : 'Add photos and the piece opens a page of its own.'}</p>
      <ShotGrid
        label="Photos of the series, in order"
        shots={photos.map((img, i) => ({ id: img.src, src: small(img), name: `Photo ${i + 1}` }))}
        onMove={(from, to) => onChange((p) => (p.photos = moved(p.photos ?? [], from, to)))}
        onRemove={(i) => onChange((p) => p.photos?.splice(i, 1))}
        add={<AddFromDrive busy={busy} onClick={onAdd} />}
      />
      {photos.length > 0 && (
        <>
          <Both label="Line under the title" v={piece.intro ?? EMPTY} on={(v) => onChange((p) => (p.intro = v))} />
          <Text label="Address" prefix="/obra/" value={piece.slug ?? ''} placeholder={auto || 'from-the-title'} hint="Empty: made from the title." onChange={(v) => onChange((p) => (p.slug = v.toLowerCase().replace(/[^a-z0-9-]/g, '-')))} />
        </>
      )}
    </section>
  );
}
