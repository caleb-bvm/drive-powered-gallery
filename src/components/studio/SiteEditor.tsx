'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { copyDrivePhoto, draftSite, saveSite, uploadImage } from '@/app/studio/actions';
import { piecePhotos, setPiecePhotos, slugify, type Img, type Piece, type SiteContent } from '@/lib/content-types';
import { changeMeta, metaType, metaYear, typesInUse, type Category } from '@/lib/categories';
import type { CoverageId } from '@/lib/coverage';
import { ratioOf } from '@/lib/photo-rows';
import { replaceOnWall } from '@/lib/portfolio';
import { SymCall, SymViewCarousel, SymDelete, SymHome, SymPalette, SymPerson, SymGridView, SymPreview, SymSell } from '@/components/m3/icons';
import { Both, Card, Fields, Switch, Text, Wrong, Year } from './form';
import { AddFromDrive, AddPhotos, CropStage, heroHole, HeroScreen, PhotoDialog, ShotGrid, small } from './photos';
import { CategoryPicker } from './CategoryPicker';
import { DrivePicker } from './DrivePicker';
import type { DrivePhoto } from './FolderBrowser';
import { LookPanel } from './LookPanel';
import { PortfolioPanel } from './PortfolioPanel';
import { ServicesPanel } from './ServicesPanel';
import { SaveBar } from './SaveBar';
import { siteChanges, type SiteTab } from '@/lib/site-changes';
import { Tabs } from './Tabs';
import { SitePreview, SiteReview } from './SitePreview';
import { useSnack } from '@/components/m3/Snack';
import { moved } from './useSortable';
import { tried } from './tried';

const TABS = [
  ['look', 'Look', SymPalette],
  ['hero', 'Home', SymHome],
  ['work', 'Selected work', SymViewCarousel],
  ['services', 'Services', SymSell],
  ['portfolio', 'Portfolio', SymGridView],
  ['about', 'About', SymPerson],
  ['contact', 'Contact', SymCall],
] as const satisfies readonly (readonly [SiteTab, string, unknown])[];

/** How the home of Material 3 Expressive shows a slide: alone and at 3:2, whatever the screen. */
const STAGE = [{ id: 'site', name: 'On the site', ratio: 1.5 }];
/** From here up the preview is beside the form. The same width as in editor.css. */
const WIDE = '(min-width: 1200px)';
/** How many pieces the home page shows. */
const ON_HOME = 5;
const EMPTY = { es: '', en: '' };
const slideImgs = (d: SiteContent) => d.hero.slides.map((x) => x.img);
const pieceImgs = (d: SiteContent) => d.work.pieces.map((x) => x.img);
/** The piece a photo belongs to, by its cover or, if that changed meanwhile, by any of its photos. */
const pieceWith = (d: SiteContent, src: string) => d.work.pieces.find((x) => x.img.src === src) ?? d.work.pieces.find((x) => x.photos?.some((y) => y.src === src));
const wallImgs = (d: SiteContent) => d.portfolio.wall.map((x) => x.img);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function SiteEditor({ initial, categories, initialTab, withPage }: { initial: SiteContent; /** the services that have a page: the ones with packages */ withPage: CoverageId[]; categories: Category[]; initialTab?: string }) {
  const [saved, setSaved] = useState(() => clone(initial));
  const [c, setC] = useState(() => clone(initial));
  const [tab, setTab] = useState<SiteTab>(() => (TABS.some(([k]) => k === initialTab) ? (initialTab as SiteTab) : 'hero'));
  const toast = useSnack();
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
      const r = await tried(saveSite(c));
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
  /** On a narrower screen there is no preview beside the form: nothing is drawn until it is opened. */
  const [beside, setBeside] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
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
  /** What the server draws. The colours of the interface are put on the page in sight, without loading it again. */
  const drawing = useMemo(() => JSON.stringify({ ...c, ui: !!c.ui?.expressive }), [c]);
  const expressive = !!c.ui?.expressive;
  /** An effect of the public site, on until it is turned off. Back as it was published, it leaves nothing to publish. */
  const turn = (off: 'xmasOff' | 'staticOff' | 'powerOff', on: boolean) =>
    set((d) => {
      if (on && saved[off] === undefined) delete d[off];
      else d[off] = !on;
    });
  const wasExpressive = useRef(expressive);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    // the switch is not typed: it is seen at once
    const t = setTimeout(() => setDrawn((n) => n + 1), wasExpressive.current === expressive ? 700 : 0);
    wasExpressive.current = expressive;
    return () => clearTimeout(t);
  }, [drawing, expressive]);
  const changes = useMemo(() => siteChanges(saved, c), [saved, c]);
  const look = () => setFull(true);
  const preview = { ui: c.ui, tab, cov, onCov: setCov, drawn, sync, withPage, changes, onTab: (t: SiteTab) => go(t) };

  const go = (t: SiteTab) => {
    setTab(t);
    setOpen(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
    // in the address too, so a reload comes back here. Without the mark of Next, which then takes note of it
    const { __NA: _, ...state } = window.history.state ?? {};
    window.history.replaceState(state, '', `?tab=${t}`);
  };
  const slides = c.hero.slides;
  const pieces = c.work.pieces;
  const s = tab === 'hero' && open !== null ? slides[open] : undefined;
  const w = tab === 'work' && open !== null ? pieces[open] : undefined;
  const portrait = c.about.portrait;

  return (
    <>
      <header className="ed-head">
        <h1 className="t-headline-l em">Site</h1>
        {!beside && (
          <button type="button" className="m-btn tonal m-state" onClick={look}>
            <SymPreview />
            Preview
          </button>
        )}
        <Tabs label="Parts of the site" current={tab}>
          {TABS.map(([k, name, Icon]) => (
            <button key={k} type="button" className="s-tab m-state" aria-pressed={tab === k} onClick={() => go(k)}>
              <Icon fill={tab === k} />
              {name}
            </button>
          ))}
        </Tabs>
      </header>
      <div className="ed-cols">
        <div className="ed-form">
          {error && !dirty && <Wrong>{error}</Wrong>}

          {tab === 'look' && (
            <>
              <LookPanel ui={c.ui} photos={slideImgs(c)} onChange={(ui) => set((d) => (d.ui = ui))} />
              {expressive && (
                <Card title="Effects" hint="In the colours of the palette. Visitors who ask their device for less motion see neither.">
                  <Fields>
                    <Switch
                      size="l"
                      label="Static between pages"
                      hint={c.staticOff ? 'Off. One page moves into the next.' : 'On. Each page is a channel: static covers the change from one to another.'}
                      on={!c.staticOff}
                      set={(v) => turn('staticOff', v)}
                    />
                    <Switch
                      size="l"
                      label="Television on entering"
                      hint={c.powerOff ? 'Off. The home page is there at once.' : 'On. The home page turns on like an old television, once in each tab. Open your site in a new tab to see it.'}
                      on={!c.powerOff}
                      set={(v) => turn('powerOff', v)}
                    />
                  </Fields>
                </Card>
              )}
            </>
          )}

          {tab === 'hero' && (
            <>
              <Card title="Words over the photos">
                <Fields>
                  <Both label="Title" eg="La luz, esperando ser encontrada." v={c.hero.title} on={(v) => set((d) => (d.hero.title = v))} />
                  <Both label="Subtitle" area eg="Retratos, bodas y paisajes desde El Salvador." v={c.hero.line} on={(v) => set((d) => (d.hero.line = v))} />
                </Fields>
              </Card>
              <Card title="Slideshow" hint={`Drag to order. Press one to frame it, caption it or replace it. ${expressive ? 'They pass one at a time, beside the words on a computer and above them on a phone.' : 'They fill the screen. Upright ones share it on a computer. On a phone they pass one at a time.'}`}>
                <ShotGrid
                  label="Slides, in order"
                  captions
                  shots={slides.map((x) => ({ id: x.img.src, src: small(x.img), ratio: ratioOf(x.img), name: x.caption.es || x.caption.en || 'No caption' }))}
                  onMove={(from, to) => (set((d) => (d.hero.slides = moved(d.hero.slides, from, to))))}
                  onOpen={setOpen}
                  add={<AddFromDrive busy={busy('hero')} onClick={() => fromDrive('hero', true, slideImgs, (img) => set((d) => d.hero.slides.push({ img, caption: { ...EMPTY } })))} />}
                />
              </Card>
              <Card title="Christmas" hint="Client galleries have their own: choose a Christmas animation in each album.">
                <Fields>
                  <Switch
                    label="Christmas effects on the public site"
                    hint={c.xmasOff ? 'Off. The site looks as it does the rest of the year.' : 'Snow, a pine garland with coloured lights and a lit forest at the foot, on every public page. Turn it off when the season ends.'}
                    on={!c.xmasOff}
                    set={(v) => turn('xmasOff', v)}
                  />
                </Fields>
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
              <Card title="Pieces" hint={`The first ${ON_HOME} show on the home page. Drag to order, press one to edit it.`}>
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
              cov={cov}
              set={set}
              busy={busy}
              onLook={setCov}
              onAdd={(id) => fromDrive(`services-${id}`, true, (d) => d.services[id], (img) => set((d) => d.services[id].push(img)))}
              onReplace={(id, src, then) =>
                fromDrive('replace', false, (d) => d.services[id], (img) => {
                  set((d) => {
                    d.services[id] = d.services[id].map((x) => (x.src === src ? img : x));
                    replaceOnWall(d, src, img);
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
              onAdd={() => fromDrive('portfolio', true, wallImgs, (img) => set((d) => d.portfolio.wall.push({ img, caption: { ...EMPTY } })))}
              toast={toast}
              replacing={busy('replace')}
              onReplace={(src, then) =>
                fromDrive('replace', false, wallImgs, (img) => {
                  set((d) => {
                    const o = d.portfolio.wall.find((x) => x.img.src === src);
                    if (!o) return;
                    o.img = img;
                    // even if it is somewhere else on the site too, here it keeps the words of the portfolio
                    delete o.linked;
                  });
                  then(img.src);
                })
              }
            />
          )}

          {tab === 'about' && (
            <>
              <Card title="Your portrait" className={portrait ? `ed-portrait${ratioOf(portrait) < 1.15 ? ' upright' : ''}` : undefined}>
                {portrait ? (
                  <CropStage img={portrait} busy={!!busy('portrait')} frames={[{ id: 'site', name: 'On the site', ratio: expressive ? 1 : 0.8 }]} onFocus={(f) => set((d) => d.about.portrait && (d.about.portrait.focus = f))}>
                    <div className="s-acts">
                      <AddPhotos className="m-btn tonal m-state" multiple={false} label="Replace photo" busy={busy('portrait')} onFiles={upload} />
                      <button type="button" className="m-btn text m-state" onClick={() => set((d) => (d.about.portrait = null))}>
                        <SymDelete />
                        Remove
                      </button>
                    </div>
                  </CropStage>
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
          <SaveBar
            error={error}
            dirty={dirty}
            pending={pending}
            canSave={!up}
            onSave={publish}
            onDiscard={() => (setC(clone(saved)), setOpen(null), setError(''), toast('Changes discarded'))}
            label="Publish"
            extra={
              !beside && (
                <button type="button" className="m-btn tonal m-state" onClick={look}>
                  <SymPreview />
                  Preview
                </button>
              )
            }
            note={up?.text ?? `${changes.length || 'Some'} change${changes.length === 1 ? '' : 's'} not on the site yet`}
          />
        </div>
        {beside && <SitePreview {...preview} onFull={look} />}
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
          onReplace={() => fromDrive('replace', false, slideImgs, (img) => set((d) => { const x = d.hero.slides.find((y) => y.img.src === s.img.src); if (x) x.img = img; replaceOnWall(d, s.img.src, img); }))}
          onRemove={slides.length > 1 ? () => (set((d) => d.hero.slides.splice(open, 1)), setOpen(null)) : undefined}
          frames={expressive ? STAGE : [
            { id: 'wide', name: 'Computer', ratio: heroHole(slides.map((x) => x.img), open, 'wide'), look: <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="wide" />, shape: 1.6 },
            { id: 'tall', name: 'Phone', ratio: heroHole(slides.map((x) => x.img), open, 'tall'), look: <HeroScreen photos={slides.map((x) => x.img)} at={open} shape="tall" />, shape: 1.1 },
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
          onReplace={() => fromDrive('replace', false, (d) => [...pieceImgs(d), ...(pieceWith(d, w.img.src)?.photos ?? [])], (img) => set((d) => { const x = pieceWith(d, w.img.src); if (x) setPiecePhotos(x, piecePhotos(x).map((y) => (y.src === w.img.src ? img : y))); replaceOnWall(d, w.img.src, img); }))}
          onRemove={pieces.length > 1 ? () => (set((d) => d.work.pieces.splice(open, 1)), setOpen(null)) : undefined}
          removeLabel="Remove piece"
          frames={[{ id: 'cut', name: 'When it is cut', ratio: ratioOf(w.img) >= 1 ? 1 : 1.2 }]}
        >
          <Fields>
            <Both short label="Title" eg="Amanecer sobre Atitlán" v={w.title} on={(v) => set((d) => (d.work.pieces[open].title = v))} />
            <div className="s-pair short">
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
    </>
  );
}

/** The photos of a piece. The first is its cover; with more than one it opens a page of its own. */
function SeriesFields({ piece, busy, onChange, onAdd }: { piece: Piece; busy?: string; onChange: (fn: (p: Piece) => void) => void; onAdd: () => void }) {
  const photos = piecePhotos(piece);
  const change = (fn: (list: Img[]) => Img[]) => onChange((p) => setPiecePhotos(p, fn(piecePhotos(p))));
  return (
    <section className="ed-series">
      <h3 className="t-title-s em">Photos</h3>
      <p className="t-body-s muted">{photos.length > 1 ? 'The first one is the cover. To change it, move another to the first place.' : 'This is the cover. Add more and the piece opens a page of its own.'}</p>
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
