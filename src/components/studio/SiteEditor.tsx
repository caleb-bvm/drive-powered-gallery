'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { copyDrivePhoto, draftSite, saveSite, uploadImage } from '@/app/studio/actions';
import { piecePhotos, setPiecePhotos, slugify, type Focus, type Img, type Piece, type SiteContent } from '@/lib/content-types';
import { changeMeta, metaType, metaYear, typesInUse, type Category } from '@/lib/categories';
import type { CoverageId } from '@/lib/coverage';
import { ratioOf } from '@/lib/photo-rows';
import { IconExpand, IconLeft, IconRight } from '@/components/icons';
import { Both, Card, Dialog, Fields, Text, Year } from './form';
import { AddFromDrive, AddPhotos, CropStage, heroHole, HeroScreen, ShotGrid, small, type CropFrame } from './photos';
import { CategoryPicker } from './CategoryPicker';
import { DrivePicker } from './DrivePicker';
import type { DrivePhoto } from './FolderBrowser';
import { PortfolioPanel } from './PortfolioPanel';
import { ServicesPanel } from './ServicesPanel';
import { SaveBar } from './SaveBar';
import { siteChanges, type SiteTab } from '@/lib/site-changes';
import { Tabs } from './Tabs';
import { SitePreview, SiteReview } from './SitePreview';
import { useToast } from './Toast';
import { moved } from './useSortable';

const TABS = [
  ['hero', 'Home'],
  ['work', 'Selected work'],
  ['services', 'Services'],
  ['portfolio', 'Portfolio'],
  ['about', 'About'],
  ['contact', 'Contact'],
] as const satisfies readonly (readonly [SiteTab, string])[];

/** How many pieces the home page shows. */
const ON_HOME = 5;
const EMPTY = { es: '', en: '' };
const slideImgs = (d: SiteContent) => d.hero.slides.map((x) => x.img);
const pieceImgs = (d: SiteContent) => d.work.pieces.map((x) => x.img);
/** The piece a photo belongs to, by its cover or, if that changed meanwhile, by any of its photos. */
const pieceWith = (d: SiteContent, src: string) => d.work.pieces.find((x) => x.img.src === src) ?? d.work.pieces.find((x) => x.photos?.some((y) => y.src === src));
const ownImgs = (d: SiteContent) => d.portfolio.photos.map((x) => x.img);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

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
            <button type="button" className="ib" aria-label="Previous photo" disabled={at === 0} onClick={() => onGo(at - 1)}>
              <IconLeft />
            </button>
            <span className="t">
              {at + 1} / {of}
            </span>
            <button type="button" className="ib" aria-label="Next photo" disabled={at === of - 1} onClick={() => onGo(at + 1)}>
              <IconRight />
            </button>
          </div>
        )
      }
      foot={
        <>
          <div className="acts">
            {onReplace && <AddFromDrive className="pill" label="Replace" busy={busy} onClick={onReplace} />}
            {onRemove && (
              <button type="button" className="pill quiet" onClick={onRemove}>
                {removeLabel}
              </button>
            )}
          </div>
          <button type="button" className="pill solid" onClick={onClose}>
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

export function SiteEditor({ initial, categories, initialTab, withPage }: { initial: SiteContent; /** the services that have a page: the ones with packages */ withPage: CoverageId[]; categories: Category[]; initialTab?: string }) {
  const [saved, setSaved] = useState(() => clone(initial));
  const [c, setC] = useState(() => clone(initial));
  const [tab, setTab] = useState<SiteTab>(() => (TABS.some(([k]) => k === initialTab) ? (initialTab as SiteTab) : 'hero'));
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  /** What is on its way, and how far it is. */
  const [up, setUp] = useState<{ key: string; text: string } | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null);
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
      setFull(false);
      toast('Published. The site is updated');
    });

  /* ---- the preview: the real pages, with what is being edited ---- */

  /** Goes up when typing rests, so the preview draws what changed. */
  const [drawn, setDrawn] = useState(0);
  /** The preview over the whole window, to look at before publishing. */
  const [full, setFull] = useState(false);
  /** On a phone there is no preview beside the form: nothing is drawn until it is opened. */
  const [beside, setBeside] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1181px)');
    const on = () => setBeside(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const editing = useRef(c);
  editing.current = c;
  /** Sent before every page the preview draws, so the server always has this window's version. */
  const sync = useCallback(async () => (await draftSite(editing.current).catch(() => ({ ok: false }))).ok, []);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const t = setTimeout(() => setDrawn((n) => n + 1), 700);
    return () => clearTimeout(t);
  }, [c]);
  const changes = useMemo(() => siteChanges(saved, c), [saved, c]);
  const preview = { tab, cov, onCov: setCov, drawn, sync, withPage, changes, onTab: (t: SiteTab) => go(t) };

  const go = (t: SiteTab) => (setTab(t), setOpen(null));
  const slides = c.hero.slides;
  const pieces = c.work.pieces;
  const s = tab === 'hero' && open !== null ? slides[open] : undefined;
  const w = tab === 'work' && open !== null ? pieces[open] : undefined;
  const portrait = c.about.portrait;

  return (
    <>
      <div className="head">
        <h1>Site</h1>
        <button type="button" className="pill" onClick={() => setFull(true)}>
          <IconExpand />
          Preview
        </button>
      </div>
      <Tabs label="Parts of the site" current={tab}>
        {TABS.map(([k, l]) => (
          <button key={k} type="button" className={`tab lamp${tab === k ? ' on' : ''}`} aria-pressed={tab === k} onClick={() => go(k)}>
            {l}
          </button>
        ))}
      </Tabs>
      <div className="cols sitecols">
        <div className="cards">
          {error && !dirty && (
            <p className="err" role="alert">
              {error}
            </p>
          )}

          {tab === 'hero' && (
            <>
              <Card title="Words over the photos">
                <Fields>
                  <Both label="Title" eg="La luz, esperando ser encontrada." v={c.hero.title} on={(v) => set((d) => (d.hero.title = v))} />
                  <Both label="Subtitle" area eg="Retratos, bodas y paisajes desde El Salvador." v={c.hero.line} on={(v) => set((d) => (d.hero.line = v))} />
                </Fields>
              </Card>
              <Card title="Slideshow" hint="Drag to order. Press one to frame it, caption it or replace it.">
                <ShotGrid
                  label="Slides, in order"
                  captions
                  shots={slides.map((x) => ({ id: x.img.src, src: small(x.img), ratio: ratioOf(x.img), name: x.caption.es || x.caption.en || 'No caption' }))}
                  onMove={(from, to) => (set((d) => (d.hero.slides = moved(d.hero.slides, from, to))))}
                  onOpen={setOpen}
                  add={<AddFromDrive busy={busy('hero')} onClick={() => fromDrive('hero', true, slideImgs, (img) => set((d) => d.hero.slides.push({ img, caption: { ...EMPTY } })))} />}
                />
                <p className="small">Photos fill the screen. Upright ones share it on a computer, wide ones on a phone.</p>
              </Card>
            </>
          )}

          {tab === 'work' && (
            <>
              <Card title="Words beside the heading">
                <Fields>
                  <Both label="Line on the home page" eg="Cinco series recientes, de retratos a paisajes." v={c.work.intro} on={(v) => set((d) => (d.work.intro = v))} />
                </Fields>
              </Card>
              <Card title="Pieces" hint={`The first ${ON_HOME} show on the home page, all of them on the portfolio. Drag to order, press one to edit it.`}>
                <ShotGrid
                  label="Pieces, in order"
                  captions
                  shots={pieces.map((x, i) => ({
                    // two pieces can have the same cover
                    id: pieces.findIndex((y) => y.img.src === x.img.src) === i ? x.img.src : `${x.img.src}#${i}`,
                    src: small(x.img),
                    ratio: ratioOf(x.img),
                    name: x.title.es || x.title.en || 'Untitled',
                    note: x.photos?.length ? `Series of ${piecePhotos(x).length}` : x.meta.es || x.meta.en,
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
              <Card title="Your portrait">
                {portrait ? (
                  <>
                    <CropStage img={portrait} busy={!!busy('portrait')} frames={[{ id: 'site', name: 'On the site', ratio: 0.8 }]} onFocus={(f) => set((d) => d.about.portrait && (d.about.portrait.focus = f))}>
                      <div className="acts">
                        <AddPhotos className="pill" multiple={false} label="Replace photo" busy={busy('portrait')} onFiles={upload} />
                        <button type="button" className="pill quiet" onClick={() => set((d) => (d.about.portrait = null))}>
                          Remove
                        </button>
                      </div>
                    </CropStage>
                  </>
                ) : (
                  <div className="shots">
                    <div className="cell">
                      <AddPhotos multiple={false} label="Add your photo, from this device" busy={busy('portrait')} onFiles={upload} />
                    </div>
                  </div>
                )}
              </Card>
              <Card title="Your words">
                <Fields>
                  <Both label="Title" eg="Las fotografías siempre han sido magia para mí." v={c.about.title} on={(v) => set((d) => (d.about.title = v))} />
                  <Both label="First paragraph" hint="Also on the home page." area eg="Quién eres y desde cuándo haces fotos." v={c.about.p1} on={(v) => set((d) => (d.about.p1 = v))} />
                  <Both label="Second paragraph" hint="Only on the About page." area eg="Cómo trabajas y qué pueden esperar." v={c.about.p2} on={(v) => set((d) => (d.about.p2 = v))} />
                </Fields>
              </Card>
            </>
          )}

          {tab === 'contact' && (
            <Card title="Contact" hint="At the foot of every page.">
              <Fields>
                <Both label="Heading" eg="¿Creamos algo juntos?" v={c.contact.heading} on={(v) => set((d) => (d.contact.heading = v))} />
                <Text label="Phone and WhatsApp" type="tel" eg="+503 7000 0000" value={c.contact.phone} hint="The Contact button writes to this number." onChange={(v) => set((d) => (d.contact.phone = v))} />
                <Text label="Email" type="email" eg="hola@gmail.com" value={c.contact.email} onChange={(v) => set((d) => (d.contact.email = v))} />
                <Text label="Instagram" eg="@caleb.bvm" value={c.contact.instagram} autoCapitalize="none" spellCheck={false} onChange={(v) => set((d) => (d.contact.instagram = v))} />
                <Text label="Based in" eg="El Salvador" value={c.contact.location} onChange={(v) => set((d) => (d.contact.location = v))} />
              </Fields>
            </Card>
          )}
        </div>
        {beside && <SitePreview {...preview} />}
      </div>

      {s && open !== null && (
        <PhotoDialog
          title="Slide"
          img={s.img}
          at={open}
          of={slides.length}
          onGo={setOpen}
          busy={busy('replace')}
          onClose={() => setOpen(null)}
          onFocus={(f) => set((d) => (d.hero.slides[open].img.focus = f))}
          onReplace={() => fromDrive('replace', false, slideImgs, (img) => set((d) => { const x = d.hero.slides.find((y) => y.img.src === s.img.src); if (x) x.img = img; }))}
          onRemove={slides.length > 1 ? () => (set((d) => d.hero.slides.splice(open, 1)), setOpen(null)) : undefined}
          frames={[
            { id: 'wide', name: 'Computer', ratio: heroHole(slides.map((x) => x.img), open, 'wide'), look: <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="wide" />, shape: 1.6 },
            { id: 'tall', name: 'Phone', ratio: heroHole(slides.map((x) => x.img), open, 'tall'), look: <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="tall" />, shape: 0.6 },
          ]}
        >
          <Fields>
            <Both label="Caption" eg="Volcán de Agua al atardecer, 2026" v={s.caption} on={(v) => set((d) => (d.hero.slides[open].caption = v))} />
          </Fields>
        </PhotoDialog>
      )}

      {w && open !== null && (
        <PhotoDialog
          title="Piece"
          more
          img={w.img}
          at={open}
          of={pieces.length}
          onGo={setOpen}
          busy={busy('replace')}
          onClose={() => setOpen(null)}
          onFocus={(f) => set((d) => (d.work.pieces[open].img.focus = f))}
          onReplace={() => fromDrive('replace', false, (d) => [...pieceImgs(d), ...(pieceWith(d, w.img.src)?.photos ?? [])], (img) => set((d) => { const x = pieceWith(d, w.img.src); if (x) setPiecePhotos(x, piecePhotos(x).map((y) => (y.src === w.img.src ? img : y))); }))}
          onRemove={pieces.length > 1 ? () => (set((d) => d.work.pieces.splice(open, 1)), setOpen(null)) : undefined}
          removeLabel="Remove piece"
          frames={[{ id: 'cut', name: 'When it is cut', ratio: ratioOf(w.img) >= 1 ? 1 : 1.2 }]}
        >
          <Fields>
            <Both short label="Title" eg="Amanecer sobre Atitlán" v={w.title} on={(v) => set((d) => (d.work.pieces[open].title = v))} />
            <div className="pair short">
              <CategoryPicker id="piece-cat" value={metaType(w.meta)} categories={categories} used={typesInUse(pieces)} none={{ ...EMPTY, label: 'No category' }} onPick={(type) => set((d) => (d.work.pieces[open].meta = changeMeta(w.meta, { type })))} />
              <Year key={open} value={metaYear(w.meta)} onChange={(year) => set((d) => (d.work.pieces[open].meta = changeMeta(w.meta, { year })))} />
            </div>
            {!!w.photos?.length && (
              <>
                <Both label="Subtitle" eg="Una mañana de niebla en el lago." v={w.intro ?? EMPTY} on={(v) => set((d) => (d.work.pieces[open].intro = v))} />
                <Text size="full" label="Address" prefix="/portfolio/" value={w.slug ?? ''} placeholder={slugify(w.title.en || w.title.es) || 'from-the-title'} hint="Empty: made from the English title." onChange={(v) => set((d) => (d.work.pieces[open].slug = v.toLowerCase().replace(/[^a-z0-9-]/g, '-')))} />
              </>
            )}
          </Fields>
          <SeriesFields
            key={open}
            piece={w}
            busy={busy(`series-${open}`)}
            onChange={(fn) => set((d) => fn(d.work.pieces[open]))}
            onAdd={() => fromDrive(`series-${open}`, true, (d) => { const x = pieceWith(d, w.img.src); return x ? piecePhotos(x) : []; }, (img) => set((d) => { const x = pieceWith(d, w.img.src); if (x) setPiecePhotos(x, [...piecePhotos(x), img]); }))}
          />
        </PhotoDialog>
      )}

      {full && <SiteReview {...preview} dirty={dirty} pending={pending} ready={!up} error={error} onPublish={publish} onClose={() => setFull(false)} />}

      {picker && <DrivePicker {...picker} onClose={() => setPicker(null)} />}

      <SaveBar
        error={error}
        dirty={dirty}
        pending={pending}
        canSave={!up}
        onSave={publish}
        onDiscard={() => (setC(clone(saved)), setOpen(null), setError(''), toast('Changes discarded'))}
        label="Publish"
        extra={
          <button type="button" className="pill only-narrow" onClick={() => setFull(true)}>
            Preview
          </button>
        }
        note={up?.text ?? `${changes.length || 'Some'} change${changes.length === 1 ? '' : 's'} not on the site yet`}
      />
      {Toast}
    </>
  );
}

/** The photos of a piece. The first is its cover; with more than one it opens a page of its own. */
function SeriesFields({ piece, busy, onChange, onAdd }: { piece: Piece; busy?: string; onChange: (fn: (p: Piece) => void) => void; onAdd: () => void }) {
  const photos = piecePhotos(piece);
  const change = (fn: (list: Img[]) => Img[]) => onChange((p) => setPiecePhotos(p, fn(piecePhotos(p))));
  return (
    <section className="group">
      <h3>Photos</h3>
      <p className="small">{photos.length > 1 ? 'The first one is the cover. To change it, move another to the first place.' : 'This is the cover. Add more and the piece opens a page of its own.'}</p>
      <ShotGrid
        label="Photos of the piece, the cover first"
        first="Make cover"
        shots={photos.map((img, i) => ({ id: img.src, src: small(img), ratio: ratioOf(img), name: i ? `Photo ${i + 1}` : 'Cover', badge: i ? undefined : 'Cover' }))}
        onMove={(from, to) => change((list) => moved(list, from, to))}
        // while photos are on their way, they need the ones that are here to find their piece
        onRemove={photos.length > 1 && !busy ? (i) => change((list) => list.filter((_, k) => k !== i)) : undefined}
        add={<AddFromDrive busy={busy} onClick={onAdd} />}
      />
    </section>
  );
}
