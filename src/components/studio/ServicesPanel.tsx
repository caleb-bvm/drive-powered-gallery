'use client';

import { useState } from 'react';
import { groupTitle } from '@/lib/portfolio';
import { COVERAGES, type CoverageId } from '@/lib/coverage';
import type { Img, SiteContent } from '@/lib/content-types';
import { Card, Fields, Switch } from './form';
import { ratioOf } from '@/lib/photo-rows';
import { AddFromDrive, ShotGrid, small } from './photos';
import { PhotoDialog } from './SiteEditor';
import { moved } from './useSortable';

/** The photos of each services page. A page without photos is set in type alone. */
export function ServicesPanel({ c, set, busy, onAdd, onReplace, onLook }: { c: SiteContent; set: (fn: (d: SiteContent) => void) => void; busy: (key: string) => string | undefined; onAdd: (id: CoverageId) => void; /** `then` gets the address of the new photo */ onReplace: (id: CoverageId, src: string, then: (next: string) => void) => void; /** the page to show in the preview */ onLook: (id: CoverageId) => void }) {
  const [open, setOpen] = useState<{ id: CoverageId; src: string } | null>(null);
  const list: Img[] = open ? c.services[open.id] : [];
  const at = open ? list.findIndex((x) => x.src === open.src) : -1;
  const img = list[at];
  const off = c.servicesOff ?? {};
  const turn = (k: 'cover' | 'photos', id: CoverageId, on: boolean) => {
    set((d) => {
      const rest = (d.servicesOff?.[k] ?? []).filter((x) => x !== id);
      d.servicesOff = { ...d.servicesOff, [k]: on ? rest : [...rest, id] };
    });
    onLook(id);
  };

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
      {COVERAGES.map(({ id }) => {
        const photos = c.services[id];
        const none = !!off.photos?.includes(id);
        const noCover = !!off.cover?.includes(id);
        return (
          <Card key={id} title={groupTitle(id).es} hint={!photos.length ? 'No photos yet: the page shows its words and packages.' : none ? 'Its photos are kept here, and the site doesn’t show them.' : 'The first one is the cover, the others go below the packages. Drag to order, press one to frame it.'}>
            {photos.length > 0 && (
              <Fields>
                <Switch label="Show photos" hint="All the ones of this service." on={!none} set={(v) => turn('photos', id, v)} />
                <Switch label="Show the cover photo" hint="The wide one that opens its page." on={!none && !noCover} disabled={none} set={(v) => turn('cover', id, v)} />
              </Fields>
            )}
            <ShotGrid
              label={`Photos of ${groupTitle(id).es}, in order`}
              shots={photos.map((x, i) => ({ id: x.src, src: small(x), ratio: ratioOf(x), name: `Photo ${i + 1}`, badge: i ? undefined : none || noCover ? 'Cover, hidden' : 'Cover' }))}
              onMove={(from, to) => (set((d) => (d.services[id] = moved(d.services[id], from, to))), onLook(id))}
              onOpen={(i) => (setOpen({ id, src: photos[i].src }), onLook(id))}
              add={<AddFromDrive busy={busy(`services-${id}`)} onClick={() => (onLook(id), onAdd(id))} />}
            />
          </Card>
        );
      })}
      <p className="small">To put any of these photos on the portfolio too, add them from its own tab. The list of services shows the first photo of each one, with its cover hidden too, when all of them have photos; a service with its photos off gets its name on a black poster there.</p>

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
          frames={[
            { id: 'page', name: 'Opening its page', ratio: 1.5 },
            { id: 'list', name: 'List of services', ratio: 0.8 },
          ]}
        />
      )}
    </>
  );
}
