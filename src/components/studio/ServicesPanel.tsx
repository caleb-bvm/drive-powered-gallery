'use client';

import { useState } from 'react';
import { groupTitle } from '@/lib/portfolio';
import { COVERAGES, type CoverageId } from '@/lib/coverage';
import type { Img, SiteContent } from '@/lib/content-types';
import { Card } from './form';
import { AddFromDrive, Cut, ShotGrid, small } from './photos';
import { Frame, PhotoDialog } from './SiteEditor';
import { moved } from './useSortable';

/** The photos of each services page. A page without photos is set in type alone. */
export function ServicesPanel({ c, set, busy, onAdd, onReplace, onLook }: { c: SiteContent; set: (fn: (d: SiteContent) => void) => void; busy: (key: string) => string | undefined; onAdd: (id: CoverageId) => void; /** `then` gets the address of the new photo */ onReplace: (id: CoverageId, src: string, then: (next: string) => void) => void; /** the page to show in the preview */ onLook: (id: CoverageId) => void }) {
  const [open, setOpen] = useState<{ id: CoverageId; src: string } | null>(null);
  const list: Img[] = open ? c.services[open.id] : [];
  const at = open ? list.findIndex((x) => x.src === open.src) : -1;
  const img = list[at];

  return (
    <>
      {COVERAGES.map(({ id }) => {
        const photos = c.services[id];
        return (
          <Card key={id} title={groupTitle(id).es} hint={photos.length ? 'The first photo opens the page; the others go below the packages. Drag to change the order, press one to frame it.' : 'No photos yet: the page shows only its words and packages.'}>
            <ShotGrid
              label={`Photos of ${groupTitle(id).es}, in order`}
              shots={photos.map((x, i) => ({ id: x.src, src: small(x), name: `Photo ${i + 1}`, badge: i ? undefined : 'Opens the page' }))}
              onMove={(from, to) => (set((d) => (d.services[id] = moved(d.services[id], from, to))), onLook(id))}
              onOpen={(i) => (setOpen({ id, src: photos[i].src }), onLook(id))}
              add={<AddFromDrive busy={busy(`services-${id}`)} onClick={() => (onLook(id), onAdd(id))} />}
            />
          </Card>
        );
      })}
      <p className="small">These photos also go on the portfolio, where you can hide them. The list of services shows a photo on each one when all of them have photos.</p>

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
            <>
              <Frame name="Opening its page">
                <Cut img={img} ratio={1.5} />
              </Frame>
              <Frame name="In the list of services">
                <Cut img={img} ratio={0.8} />
              </Frame>
            </>
          }
        />
      )}
    </>
  );
}
