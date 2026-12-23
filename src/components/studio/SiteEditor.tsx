'use client';

import { useId, useMemo, useState, useTransition } from 'react';
import { saveSite, uploadImage } from '@/app/studio/actions';
import { slugify, type Bi, type Focus, type Img, type Piece, type SiteContent } from '@/lib/content-types';
import { focusPosition, isMediaSrc, mediaUrl } from '@/lib/site-images';
import type { Category } from '@/lib/categories';
import { useToast } from './Toast';
import { PortfolioPanel } from './PortfolioPanel';
import type { PagePhoto } from '@/lib/portfolio';

const TABS = [
  ['hero', 'Hero'],
  ['work', 'Selected work'],
  ['portfolio', 'Portfolio'],
  ['about', 'About'],
  ['contact', 'Contact'],
] as const;
type Tab = (typeof TABS)[number][0];

const up = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 14l6-6 6 6" /></svg>;
const dn = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 10l6 6 6-6" /></svg>;
const rm = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const move = <T,>(arr: T[], i: number, d: number) => {
  const a = [...arr];
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  [a[i], a[j]] = [a[j], a[i]];
  return a;
};

export function SiteEditor({ initial, categories, pagePhotos, initialTab }: { initial: SiteContent; categories: Category[]; pagePhotos: PagePhoto[]; initialTab?: string }) {
  const [saved, setSaved] = useState(() => clone(initial));
  const [c, setC] = useState(() => clone(initial));
  const [tab, setTab] = useState<Tab>(() => (TABS.some(([k]) => k === initialTab) ? (initialTab as Tab) : 'hero'));
  const [toast, Toast] = useToast();
  const listId = useId();
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const dirty = useMemo(() => JSON.stringify(c) !== JSON.stringify(saved), [c, saved]);

  const set = (fn: (d: SiteContent) => void) =>
    setC((prev) => {
      const d = clone(prev);
      fn(d);
      return d;
    });

  const upload = async (key: string, file: File | undefined, apply: (img: Img) => void) => {
    if (!file) return;
    setUploading(key);
    setError('');
    const fd = new FormData();
    fd.set('file', file);
    const r = await uploadImage(fd);
    setUploading('');
    if (!r.ok) return setError(r.error);
    apply(r.img);
    toast('Image uploaded. Publish to put it live');
  };

  const publish = () =>
    start(async () => {
      setError('');
      const r = await saveSite(c);
      if (!r.ok) return setError(r.error);
      // the server fills in series slugs
      const next = r.content ?? c;
      setSaved(clone(next));
      setC(clone(next));
      toast('Published. The site is updated');
    });

  return (
    <>
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {error && <p className="err">{error}</p>}
      <div style={{ paddingBottom: 160 }}>
        {tab === 'hero' && (
          <>
            <section className="step">
              <h2>Opening text</h2>
              <p>Large title over the slideshow.</p>
              <Pair label="Title" v={c.hero.title} on={(v) => set((d) => (d.hero.title = v))} />
              <div style={{ height: 12 }} />
              <Pair label="Line under the title" area v={c.hero.line} on={(v) => set((d) => (d.hero.line = v))} />
            </section>
            <section className="step">
              <h2>Slideshow</h2>
              <p>Crossfades every 6 seconds, in this order. Made for 3:2 camera photos: wide screens show nearly the whole frame, phones show a crop. Click a photo to mark what must stay in frame.</p>
              {c.hero.slides.map((s, i) => (
                <div className="item" key={s.img.src + i}>
                  <ImageSlot
                    img={s.img}
                    busy={uploading === `hero${i}`}
                    onFile={(f) => upload(`hero${i}`, f, (img) => set((d) => (d.hero.slides[i].img = img)))}
                    onFocus={(focus) => set((d) => (d.hero.slides[i].img.focus = focus))}
                  />
                  <Pair label="Caption" v={s.caption} on={(v) => set((d) => (d.hero.slides[i].caption = v))} />
                  <Order i={i} n={c.hero.slides.length} onMove={(dd) => set((d) => (d.hero.slides = move(d.hero.slides, i, dd)))} onRemove={c.hero.slides.length > 1 ? () => set((d) => d.hero.slides.splice(i, 1)) : undefined} />
                </div>
              ))}
              <div style={{ marginTop: 16 }}>
                <label className="pill" style={{ cursor: 'pointer' }}>
                  {uploading === 'hero-new' ? 'Uploading…' : 'Add a slide'}
                  <input type="file" accept="image/*" hidden onChange={(e) => upload('hero-new', e.target.files?.[0], (img) => set((d) => d.hero.slides.push({ img, caption: { es: '', en: '' } })))} />
                </label>
              </div>
            </section>
          </>
        )}

        {tab === 'work' && (
          <section className="step">
            <h2>Selected work</h2>
            <p>The first 4 pieces show on the home page, the first one largest. Every piece and its series photos also go on the Portfolio. Click a photo to mark what must stay in frame when it&apos;s cropped.</p>
            <Pair label="Line beside the heading on the home page" v={c.work.intro} on={(v) => set((d) => (d.work.intro = v))} />
            {c.work.pieces.map((w, i) => (
              <div className="item" key={w.img.src + i}>
                <ImageSlot
                  img={w.img}
                  busy={uploading === `work${i}`}
                  onFile={(f) => upload(`work${i}`, f, (img) => set((d) => (d.work.pieces[i].img = img)))}
                  onFocus={(focus) => set((d) => (d.work.pieces[i].img.focus = focus))}
                />
                <div style={{ display: 'grid', gap: 12 }}>
                  <Pair label="Title" v={w.title} on={(v) => set((d) => (d.work.pieces[i].title = v))} />
                  <Pair label="Type and year" v={w.meta} list={listId} on={(v) => set((d) => (d.work.pieces[i].meta = v))} />
                  <SeriesFields
                    piece={w}
                    busy={uploading === `series${i}`}
                    onChange={(fn) => set((d) => fn(d.work.pieces[i]))}
                    onFiles={async (files) => {
                      for (const f of files) await upload(`series${i}`, f, (img) => set((d) => (d.work.pieces[i].photos = [...(d.work.pieces[i].photos ?? []), img])));
                    }}
                  />
                </div>
                <Order i={i} n={c.work.pieces.length} onMove={(dd) => set((d) => (d.work.pieces = move(d.work.pieces, i, dd)))} onRemove={c.work.pieces.length > 1 ? () => set((d) => d.work.pieces.splice(i, 1)) : undefined} />
              </div>
            ))}
            <div style={{ marginTop: 16 }}>
              <label className="pill" style={{ cursor: 'pointer' }}>
                {uploading === 'work-new' ? 'Uploading…' : 'Add a piece'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => upload('work-new', e.target.files?.[0], (img) => set((d) => d.work.pieces.push({ img, title: { es: '', en: '' }, meta: { es: '', en: '' } })))}
                />
              </label>
            </div>
          </section>
        )}

        {tab === 'portfolio' && (
          <PortfolioPanel
            c={c}
            set={set}
            pagePhotos={pagePhotos}
            busy={uploading === 'portfolio'}
            onTab={setTab}
            onFiles={async (files) => {
              for (const f of files) await upload('portfolio', f, (img) => set((d) => d.portfolio.photos.push({ img, caption: { es: '', en: '' } })));
            }}
          />
        )}

        {tab === 'about' && (
          <section className="step">
            <h2>About</h2>
            <p>Your photo and two short paragraphs.</p>
            <div className="portrait">
              <div className="ph">{c.about.portrait ? <img src={c.about.portrait.src} alt="" /> : 'No photo yet'}</div>
              <div>
                <label className="pill" style={{ cursor: 'pointer' }}>
                  {uploading === 'portrait' ? 'Uploading…' : c.about.portrait ? 'Replace portrait' : 'Upload portrait'}
                  <input type="file" accept="image/*" hidden onChange={(e) => upload('portrait', e.target.files?.[0], (img) => set((d) => (d.about.portrait = img)))} />
                </label>
                {c.about.portrait && (
                  <button className="pill quiet" style={{ marginLeft: 8 }} onClick={() => set((d) => (d.about.portrait = null))}>
                    Remove
                  </button>
                )}
                <p className="small" style={{ margin: '10px 0 0' }}>
                  Portrait, 4:5. It&apos;s resized for the web; the original stays with you.
                </p>
              </div>
            </div>
            <Pair label="Title" v={c.about.title} on={(v) => set((d) => (d.about.title = v))} />
            <div style={{ height: 12 }} />
            <Pair label="First paragraph" area v={c.about.p1} on={(v) => set((d) => (d.about.p1 = v))} />
            <div style={{ height: 12 }} />
            <Pair label="Second paragraph" area v={c.about.p2} on={(v) => set((d) => (d.about.p2 = v))} />
          </section>
        )}

        {tab === 'contact' && (
          <section className="step">
            <h2>Contact</h2>
            <p>Shown in the footer. The Contact button opens an email to the address here.</p>
            <Pair label="Heading" v={c.contact.heading} on={(v) => set((d) => (d.contact.heading = v))} />
            <div className="fgrid" style={{ marginTop: 16 }}>
              {(
                [
                  ['email', 'Email', 'email'],
                  ['phone', 'Phone and WhatsApp', 'tel'],
                  ['instagram', 'Instagram', 'text'],
                  ['location', 'Based in', 'text'],
                ] as const
              ).map(([k, l, type]) => (
                <div className="f" key={k}>
                  <label htmlFor={`ct-${k}`}>{l}</label>
                  <input id={`ct-${k}`} type={type} value={c.contact[k]} onChange={(e) => set((d) => (d.contact[k] = e.target.value))} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className={`savebar gut${dirty ? ' on' : ''}`}>
        <span>Unsaved changes</span>
        <div className="acts">
          <button className="pill quiet" onClick={() => (setC(clone(saved)), toast('Changes discarded'))}>
            Discard
          </button>
          <button className="pill solid" disabled={pending} onClick={publish}>
            Publish changes
          </button>
        </div>
      </div>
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

export function Pair({ label, v, on, area, list }: { label: string; v: Bi; on: (v: Bi) => void; area?: boolean; list?: string }) {
  const uid = useId();
  const field = (lang: 'es' | 'en') => {
    const id = `${uid}-${lang}`;
    const props = {
      id,
      value: v[lang],
      placeholder: lang === 'en' ? 'Falls back to Spanish' : '',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => on({ ...v, [lang]: e.target.value }),
    };
    return (
      <div className="f">
        <label htmlFor={id}>
          <b>{lang.toUpperCase()}</b>
          {label}
        </label>
        {area ? <textarea {...props} /> : <input {...props} list={list ? `${list}-${lang}` : undefined} />}
      </div>
    );
  };
  return (
    <div className="bi">
      {field('es')}
      {field('en')}
    </div>
  );
}

function ImageSlot({
  img,
  busy,
  onFile,
  onFocus,
}: {
  img: Img;
  busy: boolean;
  onFile: (f: File | undefined) => void;
  onFocus?: (f: Focus) => void;
}) {
  const thumb = isMediaSrc(img.src) ? mediaUrl(img.src, 640) : img.src;
  const replace = (
    <input type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
  );
  if (!onFocus)
    return (
      <label className="im" style={{ cursor: 'pointer' }} title="Replace image">
        <img src={thumb} alt="" style={{ opacity: busy ? 0.3 : 1 }} />
        {replace}
      </label>
    );

  const f = img.focus ?? { x: 50, y: 50 };
  const pick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onFocus({ x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) });
  };
  return (
    <div className="slot">
      <button
        type="button"
        className="focus"
        style={{ aspectRatio: `${img.w || 3} / ${img.h || 2}` }}
        title="Click the part of the photo that must stay in frame"
        aria-label="Set focus point"
        onClick={pick}
      >
        <img src={thumb} alt="" style={{ opacity: busy ? 0.3 : 1 }} />
        <span className="dot" style={{ left: `${f.x}%`, top: `${f.y}%` }} />
      </button>
      <div className="crops" aria-hidden="true">
        <span title="Phone">
          <img src={thumb} alt="" style={{ objectPosition: focusPosition(img.focus) }} />
        </span>
        <small>Phone crop</small>
      </div>
      <label className="pill quiet tiny" style={{ cursor: 'pointer' }}>
        {busy ? 'Uploading…' : 'Replace'}
        {replace}
      </label>
    </div>
  );
}

/** The piece's own page: address, one-line intro and the series photos. Without photos the piece stays a plain picture. */
function SeriesFields({ piece, busy, onChange, onFiles }: { piece: Piece; busy: boolean; onChange: (fn: (p: Piece) => void) => void; onFiles: (files: File[]) => Promise<void> }) {
  const uid = useId();
  const photos = piece.photos ?? [];
  const auto = slugify(piece.title.es || piece.title.en);
  return (
    <details className="series" open={photos.length > 0 || undefined}>
      <summary>
        Series page <span className="small">{photos.length ? `${photos.length} photo${photos.length === 1 ? '' : 's'}, opens at /obra/${piece.slug || auto}` : 'add photos to make this piece clickable'}</span>
      </summary>
      <div className="f">
        <label htmlFor={`${uid}-slug`}>Address</label>
        <input
          id={`${uid}-slug`}
          value={piece.slug ?? ''}
          placeholder={auto || 'from the title'}
          onChange={(e) => onChange((p) => (p.slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')))}
        />
      </div>
      <Pair label="One line under the title" v={piece.intro ?? { es: '', en: '' }} on={(v) => onChange((p) => (p.intro = v))} />
      {photos.length > 0 && (
        <ul className="sphotos">
          {photos.map((img, j) => (
            <li key={img.src + j}>
              <img src={isMediaSrc(img.src) ? mediaUrl(img.src, 640) : img.src} alt="" />
              <span className="ord">
                <button className="ib" disabled={j === 0} aria-label="Move earlier" onClick={() => onChange((p) => (p.photos = move(p.photos ?? [], j, -1)))}>
                  {up}
                </button>
                <button className="ib" disabled={j === photos.length - 1} aria-label="Move later" onClick={() => onChange((p) => (p.photos = move(p.photos ?? [], j, 1)))}>
                  {dn}
                </button>
                <button className="ib" aria-label="Remove photo" onClick={() => onChange((p) => p.photos?.splice(j, 1))}>
                  {rm}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <label className="pill tiny" style={{ cursor: 'pointer' }}>
        {busy ? 'Uploading…' : 'Add series photos'}
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            void onFiles(files);
          }}
        />
      </label>
      <p className="small" style={{ margin: 0 }}>Shown whole, in this order, one under the other or in pairs. 3:2 camera photos and portraits both work.</p>
    </details>
  );
}

function Order({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: number) => void; onRemove?: () => void }) {
  return (
    <div className="ord">
      <button className="ib" disabled={i === 0} aria-label="Move up" onClick={() => onMove(-1)}>
        {up}
      </button>
      <button className="ib" disabled={i === n - 1} aria-label="Move down" onClick={() => onMove(1)}>
        {dn}
      </button>
      {onRemove && (
        <button className="ib" aria-label="Remove" onClick={onRemove}>
          {rm}
        </button>
      )}
    </div>
  );
}
