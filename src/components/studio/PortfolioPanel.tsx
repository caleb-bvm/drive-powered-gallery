'use client';

import type { Img, SiteContent } from '@/lib/content-types';
import { wallItems, type PagePhoto, type WallSource } from '@/lib/portfolio';
import { focusPosition, isMediaSrc, mediaUrl } from '@/lib/site-images';
import { Pair } from './SiteEditor';
import { ratioVar } from '@/components/site/PhotoRows';

const SOURCE: Record<WallSource, string> = {
  work: 'Selected work',
  series: 'Series',
  own: 'Portfolio only',
  page: 'Services page',
  hero: 'Slideshow',
};

const thumb = (img: Img) => (isMediaSrc(img.src) ? mediaUrl(img.src, 640) : img.src);

/**
 * The portfolio tab of the site editor: the wall as visitors will see it, in
 * order, where any photo can open the page or be left off, plus the photos
 * that are only on the portfolio.
 */
export function PortfolioPanel({
  c,
  set,
  pagePhotos,
  busy,
  onFiles,
  onTab,
}: {
  c: SiteContent;
  set: (fn: (d: SiteContent) => void) => void;
  pagePhotos: PagePhoto[];
  busy: boolean;
  onFiles: (files: File[]) => Promise<void>;
  onTab: (tab: 'hero' | 'work') => void;
}) {
  const all = wallItems(c, pagePhotos);
  const hidden = new Set(c.portfolio.hidden);
  const shown = all.filter((w) => !hidden.has(w.img.src));
  let leadAt = c.portfolio.lead ? shown.findIndex((w) => w.img.src === c.portfolio.lead) : -1;
  if (leadAt < 0) leadAt = Math.max(0, shown.findIndex((w) => w.img.w >= w.img.h));
  const lead = shown[leadAt]?.img.src;
  // Wall order, opening photo first; hidden photos stay where they would be
  const order = lead ? [all.find((w) => w.img.src === lead)!, ...all.filter((w) => w.img.src !== lead)] : all;

  const toggle = (src: string) =>
    set((d) => {
      const h = new Set(d.portfolio.hidden);
      if (h.has(src)) h.delete(src);
      else {
        h.add(src);
        if (d.portfolio.lead === src) delete d.portfolio.lead;
      }
      d.portfolio.hidden = [...h];
    });
  const own = c.portfolio.photos;

  const addButton = (label: string, main = false) => (
    <label className={main ? 'pill solid' : 'pill'}>
      {busy ? 'Uploading…' : label}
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
  );

  return (
    <>
      <section className="step">
        <h2>Opening text</h2>
        <p>Over the first photo, under the title &ldquo;Portafolio&rdquo;.</p>
        <Pair label="Line under the title" v={c.portfolio.intro} on={(v) => set((d) => (d.portfolio.intro = v))} />
      </section>

      <section className="step">
        <div className="phead">
          <div>
            <h2>The wall</h2>
            <p>
              {shown.length} of {all.length} photos shown, in this order. The first one opens the page.
            </p>
          </div>
          <div className="acts">
            {addButton('Add photos', true)}
            <a className="pill" href="/portafolio" target="_blank" rel="noopener">
              View page
            </a>
          </div>
        </div>
        {all.length === 0 ? (
          <p className="small">No photos yet. Add some here, or in Selected work.</p>
        ) : (
          <ul className="pwall">
            {order.map((w) => {
              const off = hidden.has(w.img.src);
              const isLead = w.img.src === lead;
              return (
                <li key={w.img.src} className={off ? 'off' : isLead ? 'lead' : undefined}>
                  <div className="pph">
                    <img src={thumb(w.img)} style={{ objectPosition: focusPosition(w.img) }} alt="" loading="lazy" />
                    {isLead && <span className="badge">Opens the page</span>}
                    {off && <span className="badge draft">Hidden</span>}
                  </div>
                  <div className="pmeta">
                    <b>{w.title.es || w.title.en || 'Untitled'}</b>
                    <span>{SOURCE[w.source]}</span>
                  </div>
                  <div className="pacts">
                    <button className="copy" aria-pressed={!off} onClick={() => toggle(w.img.src)}>
                      {off ? 'Show' : 'Hide'}
                    </button>
                    {!off && !isLead && (
                      <button className="copy" onClick={() => set((d) => (d.portfolio.lead = w.img.src))}>
                        Open with this
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="small">
          Photos also come from{' '}
          <button className="linkish" onClick={() => onTab('work')}>
            Selected work
          </button>{' '}
          (with their series) and the{' '}
          <button className="linkish" onClick={() => onTab('hero')}>
            slideshow
          </button>
          ; change them there. Services page photos are fixed files. Hiding a photo here only takes it off the portfolio.
        </p>
      </section>

      <section className="step">
        <h2>Photos only on the portfolio</h2>
        <p>For work that isn&apos;t a series or on the cover. They follow the selected work on the wall.</p>
        {own.map((o, i) => (
          <div className="item" key={o.img.src}>
            <div className="im" style={ratioVar(o.img)}>
              <img src={thumb(o.img)} style={{ objectPosition: focusPosition(o.img) }} alt="" />
            </div>
            <Pair label="Caption" v={o.caption} on={(v) => set((d) => (d.portfolio.photos[i].caption = v))} />
            <div className="ord">
              <button
                className="ib"
                aria-label="Remove from the portfolio"
                onClick={() =>
                  set((d) => {
                    d.portfolio.photos.splice(i, 1);
                    d.portfolio.hidden = d.portfolio.hidden.filter((s) => s !== o.img.src);
                    if (d.portfolio.lead === o.img.src) delete d.portfolio.lead;
                  })
                }
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          </div>
        ))}
        <div>{addButton(own.length ? 'Add more photos' : 'Add photos')}</div>
      </section>
    </>
  );
}
