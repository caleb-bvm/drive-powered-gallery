'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { takeOutPhotos } from '@/app/studio/actions';
import { ratioOf } from '@/lib/photo-rows';
import { Dialog, Seg, Wrong } from './form';
import { Sheet, useBig } from './photos';
import type { OrderItem } from './PhotoOrder';

/** Every photo of a published album, checked: the ones unchecked leave it and wait in "Left out". */
export function TakeOut({ albumId, photos, tabs, favourites, toast, onClose }: { albumId: string; photos: OrderItem[]; /** its chapters, with "_" for the photos without one */ tabs: { id: string; name: string }[]; favourites: string[]; toast: (s: string) => void; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [out, setOut] = useState<string[]>([]);
  const [tab, setTab] = useState('*');
  const [error, setError] = useState('');
  const [big, sizeButton] = useBig();
  const gone = new Set(out);
  const of = (t: string) => (t === '*' ? photos : photos.filter((p) => (p.chapterId ?? '_') === t));
  const left = (t: string) => of(t).filter((p) => !gone.has(p.id)).length;
  const hearts = favourites.filter((id) => gone.has(id)).length;

  const save = () =>
    start(async () => {
      setError('');
      const r = await takeOutPhotos(albumId, out).catch(() => ({ ok: false as const, error: 'It could not be saved. Reload the page and try again.' }));
      if (!r.ok) return setError(r.error);
      toast(`${r.removed} taken out. They wait in Left out`);
      router.refresh();
      onClose();
    });

  return (
    <Dialog
      title="Take photos out"
      size="tall list"
      dirty={out.length > 0}
      onClose={onClose}
      foot={
        <>
          <Wrong>{error}</Wrong>
          <span className="t-body-m muted" aria-live="polite">
            {!left('*') ? 'Leave at least one' : hearts ? `${hearts} with the client’s heart` : `${left('*')} of ${photos.length} stay`}
          </span>
          <button type="button" className="m-btn m-state" disabled={!out.length || !left('*') || pending} onClick={save}>
            {out.length ? `Take out ${out.length}` : 'Take out'}
          </button>
        </>
      }
    >
      <div className="s-tools">
        <p className="grow t-body-m muted">Uncheck the ones the client shouldn’t see. They stay in Drive, and you can put them back from Left out, without the client’s heart if they had one.</p>
        {sizeButton}
      </div>
      {tabs.length > 1 && <Seg label="Chapter" value={tab} onChange={setTab} options={[{ id: '*', name: 'All', n: left('*') }, ...tabs.map((t) => ({ ...t, n: left(t.id) }))]} />}
      <Sheet key={tab} keeping big={big} photos={of(tab).map((p) => ({ id: p.id, name: p.name, thumb: p.thumb, ratio: ratioOf(p) }))} chosen={photos.filter((p) => !gone.has(p.id)).map((p) => p.id)} onPick={(id) => setOut((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))} />
    </Dialog>
  );
}
