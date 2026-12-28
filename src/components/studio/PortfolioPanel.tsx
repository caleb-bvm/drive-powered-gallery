'use client';

import { useState } from 'react';
import type { SiteContent } from '@/lib/content-types';
import { visibleWall, wallItems, type WallSource } from '@/lib/portfolio';
import { ratioOf } from '@/lib/photo-rows';
import { FRAME } from '@/lib/hero-frames';
import { Both, Card, Fields, Seg, Switch } from './form';
import { AddFromDrive, Cell, ShotGrid, small } from './photos';
import { PhotoDialog } from './SiteEditor';
import { moved } from './useSortable';

const SOURCE: Record<WallSource, string> = {
  work: 'Selected work',
  series: 'Series',
  own: 'Only here',
  page: 'Services page',
  hero: 'Slideshow',
};

const Eye = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.8" />
    {off && <path d="M4 20 20 4" />}
  </svg>
);

/**
 * The portfolio: the wall as visitors see it, where each photo is shown or
 * hidden with one press, and the photos that are only here.
 */
export function PortfolioPanel({ c, set, busy, onAdd, replacing, onReplace, onTab }: { c: SiteContent; set: (fn: (d: SiteContent) => void) => void; busy?: string; onAdd: () => void; replacing?: string; /** `then` gets the address of the new photo */ onReplace: (src: string, then: (next: string) => void) => void; onTab: (tab: 'hero' | 'work' | 'services') => void }) {
  const [view, setView] = useState<'all' | 'shown' | 'hidden'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const all = wallItems(c);
  const hidden = new Set(c.portfolio.hidden);
  const shown = visibleWall(c);
  const lead = shown[0]?.img.src;
  // in the order of the wall, the opening photo first; hidden ones stay where they would be
  const order = [...all].sort((a, b) => Number(b.img.src === lead) - Number(a.img.src === lead));
  const list = order.filter((w) => view === 'all' || (view === 'hidden') === hidden.has(w.img.src));
  const own = c.portfolio.photos;
  const now = order.find((w) => w.img.src === open);
  const ownAt = own.findIndex((o) => o.img.src === open);

  const show = (src: string, on: boolean) =>
    set((d) => {
      d.portfolio.hidden = d.portfolio.hidden.filter((s) => s !== src);
      if (on) return;
      d.portfolio.hidden.push(src);
      if (d.portfolio.lead === src) delete d.portfolio.lead;
    });
  const drop = (src: string) =>
    set((d) => {
      d.portfolio.photos = d.portfolio.photos.filter((o) => o.img.src !== src);
      d.portfolio.hidden = d.portfolio.hidden.filter((s) => s !== src);
      if (d.portfolio.lead === src) delete d.portfolio.lead;
    });

  return (
    <>
      <Card title="Words over the first photo">
        <Fields>
          <Both label="Line under “Portafolio”" eg="Bodas, retratos y todo lo que cabe en una foto." v={c.portfolio.intro} on={(v) => set((d) => (d.portfolio.intro = v))} />
        </Fields>
      </Card>

      <Card title="Photos only on the portfolio" hint="For work that isn’t anywhere else on the site. Drag to order, press one to edit it.">
        <ShotGrid
          label="Photos only on the portfolio, in order"
          captions
          shots={own.map((o) => ({ id: o.img.src, src: small(o.img), ratio: ratioOf(o.img), name: o.caption.es || o.caption.en || 'No caption' }))}
          onMove={(from, to) => set((d) => (d.portfolio.photos = moved(d.portfolio.photos, from, to)))}
          onOpen={(i) => setOpen(own[i].img.src)}
          add={<AddFromDrive busy={busy} onClick={onAdd} />}
        />
      </Card>

      <Card title="The whole wall" hint="What visitors see, in order. The eye takes a photo off the portfolio; it stays in the other places." aside={
        <Seg
          label="Which photos"
          value={view}
          onChange={setView}
          options={[
            { id: 'all', name: 'All', n: all.length },
            { id: 'shown', name: 'Shown', n: shown.length },
            { id: 'hidden', name: 'Hidden', n: all.length - shown.length },
          ]}
        />
      }>
        {list.length ? (
          <div className="shots named">
            {list.map((w) => {
              const off = hidden.has(w.img.src);
              return (
                <Cell key={w.img.src} ratio={ratioOf(w.img)} className={off ? 'off' : ''}>
                  <button type="button" className="shot" aria-label={`Open ${w.title.es || w.title.en || 'photo'}`} onClick={() => setOpen(w.img.src)}>
                    <img src={small(w.img)} alt="" loading="lazy" />
                    {w.img.src === lead && <em>Opens the page</em>}
                  </button>
                  <span className="cname">
                    {w.title.es || w.title.en || 'Untitled'}
                    <small>{SOURCE[w.source]}</small>
                  </span>
                  <button type="button" className="eye" aria-pressed={!off} aria-label={`On the portfolio: ${w.title.es || w.title.en || 'photo'}`} title={off ? 'Hidden. Press to show it' : 'Shown. Press to hide it'} onClick={() => show(w.img.src, off)}>
                    <Eye off={off} />
                  </button>
                </Cell>
              );
            })}
          </div>
        ) : (
          <p className="small">{view === 'hidden' ? 'Nothing is hidden.' : 'No photos yet.'}</p>
        )}
      </Card>

      {now && (
        <PhotoDialog
          title={ownAt >= 0 ? 'Portfolio photo' : now.title.es || now.title.en || 'Photo'}
          img={now.img}
          at={order.indexOf(now)}
          of={order.length}
          onGo={(i) => setOpen(order[i].img.src)}
          onClose={() => setOpen(null)}
          busy={replacing}
          onFocus={ownAt >= 0 ? (f) => set((d) => (d.portfolio.photos[ownAt].img.focus = f)) : undefined}
          onReplace={ownAt >= 0 ? () => onReplace(now.img.src, (next) => setOpen((o) => (o === now.img.src ? next : o))) : undefined}
          onRemove={ownAt >= 0 ? () => (setOpen(null), drop(now.img.src)) : undefined}
          frames={[
            { id: 'wide', name: 'Opening, computer', ratio: FRAME.wide },
            { id: 'tall', name: 'Opening, phone', ratio: FRAME.tall },
          ]}
        >
          {ownAt >= 0 ? (
            <Fields>
              <Both label="Caption" eg="Fiesta en Suchitoto, 2026" v={own[ownAt].caption} on={(v) => set((d) => (d.portfolio.photos[ownAt].caption = v))} />
            </Fields>
          ) : (
            <p className="small">
              Its words and framing are in{' '}
              <button type="button" className="linkish" onClick={() => onTab(now.source === 'hero' ? 'hero' : now.source === 'page' ? 'services' : 'work')}>
                {now.source === 'hero' ? 'Home' : now.source === 'page' ? 'Services' : 'Selected work'}
              </button>
              .
            </p>
          )}
          <Fields>
            <Switch label="On the portfolio" on={!hidden.has(now.img.src)} set={(on) => show(now.img.src, on)} />
            <Switch label="Opens the page" hint={now.img.src === lead ? 'To change it, choose another photo.' : 'The large photo behind the title.'} on={now.img.src === lead} disabled={now.img.src === lead || hidden.has(now.img.src)} set={() => set((d) => (d.portfolio.lead = now.img.src))} />
          </Fields>
        </PhotoDialog>
      )}
    </>
  );
}
