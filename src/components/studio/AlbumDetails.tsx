'use client';

/* What an album is and how its gallery is dressed: a card on the page of the album, and the one window where all of it is changed. */
import { useState, useTransition, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';
import { saveDetails } from '@/app/studio/actions';
import { categoryOf, NO_CATEGORY, OTHER, type Category } from '@/lib/categories';
import type { Focus } from '@/lib/content-types';
import type { HeaderId } from '@/lib/gallery-look';
import { ORIGINAL, paletteName, samePalette, type NamedPalette, type Palette } from '@/lib/palette';
import { ratioOf } from '@/lib/photo-rows';
import { focusPosition } from '@/lib/site-images';
import { SymAnimation, SymApps, SymCrop, SymEdit, SymEvent, SymImage, SymPalette, type SymProps } from '@/components/m3/icons';
import { CategoryPicker } from './CategoryPicker';
import { CoverCuts, CoverDialog } from './CoverFrame';
import { Card, Choice, Dialog, Fields, LANGS, Switch, Text, Wrong } from './form';
import { Morph } from '@/components/m3/Page';
import { GalleryIcon, headerName, iconName, LookPicker, type Look } from './LookPicker';
import { PalettePreview, Swatch } from './PalettePicker';
import { Cut, PhotoChooser } from './photos';
import { Tabs } from './Tabs';
import { tried } from './tried';

export interface AlbumPhoto {
  id: string;
  name: string;
  thumb: string;
  large: string;
  w: number;
  h: number;
  /** where its subject is */
  focus?: Focus;
  chapter: string;
  chapterId: string | null;
}

export interface AlbumFacts {
  id: string;
  name: string;
  eventType: string;
  eventDate: string | null;
  place: string;
  allowZip: boolean;
  emailLang: string;
  photoCount: number;
  driveFolderName: string;
  coverPhotoId: string | null;
  /** the part of it chosen by hand */
  coverFocus: Focus | null;
  palette: Palette | null;
  header: HeaderId;
  icon: string | null;
}

const PARTS: { id: Part; name: string; icon: (p: SymProps) => ReactElement }[] = [
  { id: 'event', name: 'Event and cover', icon: SymEvent },
  { id: 'colours', name: 'Colours', icon: SymPalette },
  { id: 'name', name: 'Animation', icon: SymAnimation },
  { id: 'icon', name: 'Icon', icon: SymApps },
];
type Part = 'event' | 'colours' | 'name' | 'icon';

export function AlbumDetails({ album: a, photos, chapters, categories, used, palettes, toast }: { album: AlbumFacts; photos: AlbumPhoto[]; chapters: { id: string; name: string }[]; categories: Category[]; /** the ones albums already have */ used: Category[]; palettes: NamedPalette[]; toast: (s: string) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  /** The part in sight while the window is open. */
  const [part, setPart] = useState<Part | null>(null);
  const fresh = () => ({ name: a.name, eventType: a.eventType, eventDate: a.eventDate ?? '', place: a.place, coverPhotoId: a.coverPhotoId, coverFocus: a.coverFocus, allowZip: a.allowZip, emailLang: a.emailLang });
  const worn: Look = { palette: a.palette ?? ORIGINAL, header: a.header, icon: a.icon };
  const [edit, setEdit] = useState(fresh);
  const [look, setLook] = useState<Look>(worn);
  const [choosing, setChoosing] = useState(false);
  const [framing, setFraming] = useState(false);
  /** A new number draws the fields again, when the changes are undone. */
  const [turn, setTurn] = useState(0);

  const changed: Record<Part, boolean> = {
    event: JSON.stringify(edit) !== JSON.stringify(fresh()),
    colours: !samePalette(look.palette, worn.palette),
    name: look.header !== worn.header,
    icon: look.icon !== worn.icon,
  };
  const dirty = Object.values(changed).some(Boolean);
  const nameless = !edit.name.trim();

  /** A photo as the cover, showing the part chosen by hand or else its subject. */
  const asCover = (id: string | null, focus: Focus | null) => {
    const p = photos.find((x) => x.id === id);
    return p && { name: p.name, thumb: p.thumb, img: { src: p.large, w: p.w, h: p.h, focus: focus ?? p.focus } };
  };
  const cover = asCover(a.coverPhotoId, a.coverFocus);
  const now = asCover(edit.coverPhotoId, edit.coverFocus);

  const back = () => (setEdit(fresh()), setLook(worn), setError(''), setTurn((n) => n + 1));
  const open = (at: Part) => (back(), setPart(at));
  const save = () =>
    start(async () => {
      setError('');
      const r = await tried(saveDetails(a.id, { ...edit, ...look }));
      if (!r.ok) return setError(r.error);
      setPart(null);
      toast('Details saved. The client sees them the next time the gallery loads');
      router.refresh();
    });

  const facts: { at: Part; label: string; value: React.ReactNode }[] = [
    { at: 'colours', label: 'Colours', value: <><Swatch colors={worn.palette} />{paletteName(worn.palette, palettes)}</> },
    { at: 'name', label: 'Animation', value: headerName(worn.header) },
    { at: 'icon', label: 'Icon', value: <><GalleryIcon icon={worn.icon} palette={worn.palette} />{iconName(worn.icon)}</> },
    { at: 'event', label: 'Emails', value: a.emailLang === 'en' ? 'In English' : 'In Spanish' },
    { at: 'event', label: 'Download all', value: a.allowZip ? 'On' : 'Off' },
  ];

  return (
    <>
      <Card
        title="Details"
        className="al-what"
        aside={
          <button type="button" className="m-btn tonal m-state" onClick={() => open('event')}>
            <SymEdit />
            Edit
          </button>
        }
      >
        <div className="al-facts">
          {cover && (
            <button type="button" className="al-face m-state" style={{ '--r': ratioOf(cover.img) } as React.CSSProperties} aria-label="Cover. Change it" onClick={() => open('event')}>
              <Morph name={`album-${a.id}`}>
                <Cut img={cover.img} />
              </Morph>
            </button>
          )}
          <div className="s-fields">
            {facts.map((f) => (
              <button key={f.label} type="button" className="s-f al-fact m-state" onClick={() => open(f.at)}>
                <span className="s-lbl">{f.label}</span>
                <span className="al-val">{f.value}</span>
              </button>
            ))}
            <div className="s-f al-fact">
              <span className="s-lbl">Drive folder</span>
              <span className="al-val">{a.driveFolderName}</span>
            </div>
          </div>
        </div>
      </Card>

      {part && (
        <Dialog
          title="Details"
          size="parts"
          dirty={dirty}
          onSave={save}
          onClose={() => setPart(null)}
          foot={
            <>
              <Wrong>{error}</Wrong>
              <span className="t-body-m muted">{nameless ? 'Write the names to save' : dirty ? 'Not saved yet' : 'As the client sees it now'}</span>
              <div className="s-acts">
                {dirty && (
                  <button type="button" className="m-btn text m-state" disabled={pending} onClick={back}>
                    Undo
                  </button>
                )}
                <button type="button" className="m-btn m-state" disabled={pending || !dirty || nameless} onClick={save}>
                  {pending ? 'Saving…' : 'Save details'}
                </button>
              </div>
            </>
          }
        >
          <Tabs label="Parts of the details" current={part}>
            {PARTS.map(({ id, name, icon: Icon }) => (
              <button key={id} type="button" className="s-tab m-state" aria-pressed={id === part} onClick={() => setPart(id)}>
                <Icon fill={id === part} />
                {name}
                {changed[id] && <em className="al-dot" title="Changed" role="img" aria-label="changed" />}
              </button>
            ))}
          </Tabs>

          {/* the four stay drawn, so a palette kept in one is still there on coming back */}
          <div className="al-part" key={`event${turn}`} hidden={part !== 'event'}>
            <Fields>
              <Text size="full" id="enm" label="Names" value={edit.name} maxLength={60} bad={nameless && 'The client reads them when the gallery opens.'} onChange={(name) => setEdit({ ...edit, name })} />
              <CategoryPicker id="eev" value={categoryOf(edit.eventType, categories)} categories={categories} used={used} none={NO_CATEGORY} onPick={(c) => setEdit({ ...edit, eventType: c.id ?? OTHER.id })} />
              <Text label="Date" type="date" value={edit.eventDate} onChange={(eventDate) => setEdit({ ...edit, eventDate })} />
              <Text label="Place" tag="optional" eg="Suchitoto, El Salvador" value={edit.place} maxLength={80} onChange={(place) => setEdit({ ...edit, place })} />
              <Choice label="Language of the emails" options={LANGS} value={edit.emailLang === 'en' ? 'en' : 'es'} onChange={(emailLang) => setEdit({ ...edit, emailLang })} />
              <Switch label="Download all" hint="The whole gallery as ZIP files of about 2 GB." on={edit.allowZip} set={(allowZip) => setEdit({ ...edit, allowZip })} />
            </Fields>
            <section className="al-dress" aria-label="Cover">
              <div>
                <h3 className="t-title-m em">Cover</h3>
                <p className="t-body-m muted">{now?.name ?? (photos.length ? 'None' : 'Its photos are still being prepared')}</p>
                <div className="s-acts">
                  {now && (
                    <button type="button" className="m-btn tonal m-state" onClick={() => setFraming(true)}>
                      <SymCrop />
                      Choose what shows
                    </button>
                  )}
                  <button type="button" className={`m-btn m-state ${now ? 'text' : 'tonal'}`} disabled={!photos.length} onClick={() => setChoosing(true)}>
                    <SymImage />
                    {now ? 'Change photo' : 'Choose a photo'}
                  </button>
                </div>
              </div>
              {now && <CoverCuts img={now.img} onPress={() => setFraming(true)} />}
            </section>
          </div>
          {(['colours', 'name', 'icon'] as const).map((p) => (
            <div className="al-part" key={p + turn} hidden={part !== p}>
              <LookPicker part={p} value={look} onChange={setLook} name={edit.name} saved={palettes} toast={toast} />
            </div>
          ))}

          <aside className="al-look" data-part={part} aria-label="Preview">
            <PalettePreview
              colors={look.palette}
              name={edit.name}
              photo={now?.thumb}
              photoAt={now && focusPosition(now.img)}
              shots={photos.slice(0, 3).map((p) => p.thumb)}
              count={a.photoCount}
              chapter={chapters[0]?.name}
              header={look.header}
              icon={<GalleryIcon icon={look.icon} palette={look.palette} flat />}
              line={[edit.place.trim(), `${a.photoCount} photographs`].filter(Boolean).join('. ')}
            />
          </aside>

          {choosing && <PhotoChooser title="Choose the cover" photos={photos} value={edit.coverPhotoId} onPick={(coverPhotoId) => setEdit((e) => (coverPhotoId === e.coverPhotoId ? e : { ...e, coverPhotoId, coverFocus: coverPhotoId === a.coverPhotoId ? a.coverFocus : null }))} onClose={() => setChoosing(false)} />}
          {framing && now && <CoverDialog img={now.img} onFocus={(coverFocus) => setEdit((e) => ({ ...e, coverFocus }))} onAuto={edit.coverFocus ? () => setEdit((e) => ({ ...e, coverFocus: null })) : undefined} onClose={() => setFraming(false)} />}
        </Dialog>
      )}
    </>
  );
}
