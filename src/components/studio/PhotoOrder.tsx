'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { resetOrder, saveOrder } from '@/app/studio/actions';
import { ratioOf } from '@/lib/photo-rows';
import { SymHideImage, SymUndo } from '@/components/m3/icons';
import { Card, Confirm, Seg } from './form';
import { Fold } from './motion';
import { ShotGrid } from './photos';
import { TakeOut } from './TakeOut';
import { SaveBar } from './SaveBar';
import { tried } from './tried';
import { moved } from './useSortable';

export interface OrderItem {
  id: string;
  name: string;
  thumb: string;
  w: number;
  h: number;
  chapterId: string | null;
}

interface Props {
  albumId: string;
  photos: OrderItem[];
  chapters: { id: string; name: string }[];
  custom: boolean;
  favourites: string[];
  toast: (s: string) => void;
  /** Another part of the album is in sight. What saves the order stays, wherever he goes. */
  hidden: boolean;
}

type Groups = Record<string, string[]>;
const LOOSE = '_';

function grouped(photos: OrderItem[]): Groups {
  const g: Groups = {};
  for (const p of photos) (g[p.chapterId ?? LOOSE] ??= []).push(p.id);
  return g;
}

/** The order clients see by default. It changes only inside a chapter. */
export function PhotoOrder({ albumId, photos, chapters, custom, favourites, toast, hidden }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  // Keyed on the ids and their order, not the array: the album page refreshes every few
  // seconds while previews are made, and that must not wipe an order being edited.
  const sig = photos.map((p) => `${p.id}:${p.chapterId ?? ''}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(() => grouped(photos), [sig]);
  const [groups, setGroups] = useState<Groups>(initial);
  const tabs = useMemo(
    () => [
      ...(initial[LOOSE] ? [{ id: LOOSE, name: chapters.length ? 'Without chapter' : 'All photos' }] : []),
      ...chapters.filter((c) => initial[c.id]).map((c) => ({ id: c.id, name: c.name })),
    ],
    [initial, chapters],
  );
  const [tab, setTab] = useState(tabs[0]?.id ?? LOOSE);
  const [askReset, setAskReset] = useState(false);
  const [taking, setTaking] = useState(false);

  // New photos from the server (after saving or a sync): an unsaved order keeps
  // its photos where they are, drops removed ones and adds new ones at the end.
  const prev = useRef(initial);
  useEffect(() => {
    if (prev.current === initial) return;
    const before = prev.current;
    prev.current = initial;
    setGroups((g) => {
      const edited = Object.keys(before).some((k) => before[k].join() !== (g[k] ?? []).join());
      if (!edited) return initial;
      const next: Groups = {};
      for (const k of Object.keys(initial)) {
        const now = new Set(initial[k]);
        const kept = (g[k] ?? []).filter((id) => now.has(id));
        const keptSet = new Set(kept);
        next[k] = [...kept, ...initial[k].filter((id) => !keptSet.has(id))];
      }
      return next;
    });
  }, [initial]);
  useEffect(() => {
    if (!tabs.some((t) => t.id === tab) && tabs[0]) setTab(tabs[0].id);
  }, [tabs, tab]);

  const dirty = Object.keys(initial).some((k) => initial[k].join() !== (groups[k] ?? []).join());

  const save = () =>
    start(async () => {
      const all = [...(groups[LOOSE] ?? []), ...chapters.flatMap((c) => groups[c.id] ?? [])];
      const r = await tried(saveOrder(albumId, all));
      if (!r.ok) return toast(r.error);
      toast('Order saved. Clients see it next time they open the gallery');
      router.refresh();
    });
  const reset = () =>
    start(async () => {
      const r = await tried(resetOrder(albumId));
      if (!r.ok) return toast(r.error);
      setAskReset(false);
      toast('Back to the Drive order');
      router.refresh();
    });

  if (!photos.length) return null;

  return (
    <>
      <div hidden={hidden}>
        <Card
          title="Photos and their order"
          hint={`${custom ? 'Your own order' : 'The order of Drive, by file name'}. On a phone, press and hold a photo to drag it.`}
          aside={
            !dirty &&
            !askReset && (
              <>
                {custom && (
                  <button type="button" className="m-btn text m-state" onClick={() => setAskReset(true)}>
                    <SymUndo />
                    Back to Drive order
                  </button>
                )}
                <button type="button" className="m-btn tonal m-state" onClick={() => setTaking(true)}>
                  <SymHideImage />
                  Take photos out
                </button>
              </>
            )
          }
        >
          <Fold open={askReset}>
            <Confirm yes="Use Drive order" pending={pending} onYes={reset} onNo={() => setAskReset(false)}>
              <p>Puts every chapter back in the order of the file names. Your order is lost.</p>
            </Confirm>
          </Fold>
          {tabs.length > 1 && <Seg label="Chapter" value={tab} onChange={setTab} options={tabs.map((t) => ({ ...t, n: groups[t.id]?.length ?? 0 }))} />}
          <ShotGrid
            key={tab}
            label="Photo order"
            disabled={pending}
            shots={(groups[tab] ?? []).flatMap((id) => {
              const p = byId.get(id);
              return p ? [{ id, name: p.name, src: p.thumb, ratio: ratioOf(p) }] : [];
            })}
            onMove={(from, to) => setGroups((g) => ({ ...g, [tab]: moved(g[tab] ?? [], from, to) }))}
          />
          {taking && <TakeOut albumId={albumId} photos={photos} tabs={tabs} favourites={favourites} toast={toast} onClose={() => setTaking(false)} />}
        </Card>
      </div>
      <SaveBar dirty={dirty} pending={pending} onSave={save} onDiscard={() => setGroups(initial)} label="Save order" note="Photo order changed" />
    </>
  );
}
