'use client';

import { useState } from 'react';
import { groupTitle } from '@/lib/portfolio';
import { COVERAGES, type CoverageId } from '@/lib/coverage';
import type { Img, SiteContent } from '@/lib/content-types';
import { Card, Fields, Seg, Switch } from './form';
import { ratioOf } from '@/lib/photo-rows';
import { PhotoDialog, AddFromDrive, ShotGrid, small } from './photos';
import { moved } from './useSortable';

/** The photos of each services page. A page without photos is set in type alone. */
export function ServicesPanel({ c, cov, set, busy, onAdd, onReplace, onLook }: { c: SiteContent; /** the service in sight, here and in the preview */ cov: CoverageId; set: (fn: (d: SiteContent) => void) => void; busy: (key: string) => string | undefined; onAdd: (id: CoverageId) => void; /** `then` gets the address of the new photo */ onReplace: (id: CoverageId, src: string, then: (next: string) => void) => void; onLook: (id: CoverageId) => void }) {
  const [open, setOpen] = useState<{ id: CoverageId; src: string } | null>(null);
  const list: Img[] = open ? c.services[open.id] : [];
  const at = open ? list.findIndex((x) => x.src === open.src) : -1;
  const img = list[at];
  const off = c.servicesOff ?? {};
  const photos = c.services[cov];
  const none = !!off.photos?.includes(cov);
  const expressive = !!c.ui?.expressive;
  const noCover = !!off.cover?.includes(cov);
  const turn = (k: 'cover' | 'photos', on: boolean) =>
    set((d) => {
      const rest = (d.servicesOff?.[k] ?? []).filter((x) => x !== cov);
      d.servicesOff = { ...d.servicesOff, [k]: on ? rest : [...rest, cov] };
    });

  return (
    <>
      <Card title="Prices">
        <Fields>
          <Switch
            label="Show prices on the site"
            hint={off.prices ? 'Hidden for every service. What each one includes takes their place, and quotes keep their prices.' : 'For every service at once: the home page, the list of services and each page.'}
            on={!off.prices}
            set={(v) => set((d) => (d.servicesOff = { ...d.servicesOff, prices: !v }))}
          />
        </Fields>
      </Card>
      <Card title="Photos" hint="Each service has its own. The first one is the cover, the others go below the packages.">
        <div className="ed-pick">
          <Seg label="Service" options={COVERAGES.map((x) => ({ id: x.id, name: groupTitle(x.id).es, n: c.services[x.id].length }))} value={cov} onChange={onLook} />
        </div>
        {photos.length > 0 && (
          <Fields>
            <Switch label="Show photos" hint={none ? `Off. They are kept here. On the list of services it has ${expressive ? 'its icon' : 'its name on a black poster'} instead.` : 'All the ones of this service.'} on={!none} set={(v) => turn('photos', v)} />
            <Switch label="Show the cover photo" hint="The wide one that opens its page." on={!none && !noCover} disabled={none} set={(v) => turn('cover', v)} />
          </Fields>
        )}
        <p className="t-body-m muted">{photos.length ? 'Drag to order, press one to frame it.' : 'No photos yet: the page shows its words and packages.'}</p>
        <ShotGrid
          key={cov}
          label={`Photos of ${groupTitle(cov).es}, in order`}
          shots={photos.map((x, i) => ({ id: x.src, src: small(x), ratio: ratioOf(x), name: `Photo ${i + 1}`, badge: i ? undefined : none || noCover ? 'Cover, hidden' : 'Cover' }))}
          onMove={(from, to) => set((d) => (d.services[cov] = moved(d.services[cov], from, to)))}
          onOpen={(i) => setOpen({ id: cov, src: photos[i].src })}
          add={<AddFromDrive busy={busy(`services-${cov}`)} onClick={() => onAdd(cov)} />}
        />
        <p className="t-body-s muted">The list of services shows the first photo of each one, with its cover hidden too, when all of them have photos. To put any of these on the portfolio, add them from its own tab.</p>
      </Card>

      {open && img && (
        <PhotoDialog
          title={groupTitle(open.id).es}
          img={img}
          at={at}
          of={list.length}
          onGo={(i) => setOpen({ id: open.id, src: list[i].src })}
          onClose={() => setOpen(null)}
          busy={busy('replace')}
          onFocus={(f) => set((d) => (d.services[open.id][at].focus = f))}
          onReplace={() => onReplace(open.id, open.src, (src) => setOpen((o) => (o?.src === open.src ? { id: open.id, src } : o)))}
          onRemove={() => (set((d) => d.services[open.id].splice(at, 1)), setOpen(null))}
          frames={
            expressive
              ? [{ id: 'site', name: 'On the site', ratio: 1 }]
              : [
                  { id: 'page', name: 'Opening its page', ratio: 1.5 },
                  { id: 'list', name: 'List of services', ratio: 0.8 },
                ]
          }
        />
      )}
    </>
  );
}
