'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { albumProgress, lookAtCover, publishAlbum, scanFolder } from '@/app/studio/actions';
import { fmt, gb } from '@/lib/studio-format';
import { readFolderName } from '@/lib/folder-name';
import { categoryOf, NO_CATEGORY, OTHER, type Category } from '@/lib/categories';
import { DEFAULT_HEADER } from '@/lib/gallery-look';
import type { Focus } from '@/lib/content-types';
import { focusPosition } from '@/lib/site-images';
import type { KnownClient } from '@/lib/mail-types';
import { ORIGINAL, type NamedPalette } from '@/lib/palette';
import { CategoryPicker } from './CategoryPicker';
import { GalleryIcon, LookPicker, type Look } from './LookPicker';
import { CoverCuts, CoverDialog } from './CoverFrame';
import { CodeField, type CodeStatus } from './CodeField';
import { FolderBrowser } from './FolderBrowser';
import { PalettePreview } from './PalettePicker';
import { MailComposer } from './MailComposer';
import { Card, Choice, Fields, LANGS, Seg, Switch, Text, Wrong } from './form';
import { PhotoChooser, Sheet, useBig } from './photos';
import { useToast } from './Toast';
import { useUnsavedGuard } from './SaveBar';

type Scan = Extract<Awaited<ReturnType<typeof scanFolder>>, { ok: true }>;
const thumb = (id: string) => `/api/studio/thumb?id=${encodeURIComponent(id)}`;
/** Covers offered in the form itself; the rest open in a window. */
const FEW = 24;
const STEPS = [
  { id: 'folder', name: 'Photos' },
  { id: 'client', name: 'Client' },
  { id: 'cover', name: 'Cover' },
  { id: 'look', name: 'Look' },
  { id: 'access', name: 'Access' },
] as const;
type Step = (typeof STEPS)[number]['id'];
type Guess = 'name' | 'eventDate' | 'eventType';
const SAID: Record<Guess, string> = { name: 'names', eventDate: 'date', eventType: 'type of event' };
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export function NewAlbumForm({ driveMode, categories, used, palettes, clients, places }: { driveMode: string; categories: Category[]; /** the ones albums already have */ used: Category[]; palettes: NamedPalette[]; clients: KnownClient[]; /** of earlier albums */ places: string[] }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [name, setName] = useState('');
  const [eventType, setEventType] = useState('wedding');
  const [eventDate, setEventDate] = useState(today());
  const [place, setPlace] = useState('');
  const [email, setEmail] = useState('');
  const [mailing, setMailing] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [folderErr, setFolderErr] = useState('');
  const [folder, setFolder] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<string[]>([]);
  const [scan, setScan] = useState<Scan | null>(null);
  const [scanning, setScanning] = useState(false);
  /** Photos of the folder taken out of the album. */
  const [out, setOut] = useState<ReadonlySet<string>>(new Set());
  /** Looking for another folder while one is in use. */
  const [browsing, setBrowsing] = useState(false);
  const [chapter, setChapter] = useState('*');
  const [big, sizeButton] = useBig();
  const all = scan?.candidates ?? [];
  const candidates = all.filter((c) => !out.has(c.id));
  const [coverPick, setCover] = useState<string | null>(null);
  // a cover that is taken out leaves its place to the first photo, and has it again if it comes back
  const cover = candidates.some((c) => c.id === coverPick) ? coverPick : (candidates[0]?.id ?? null);
  /** What the server saw in the chosen cover: its shape and its subject. */
  const [seen, setSeen] = useState<{ id: string; ratio: number; focus: Focus } | null>(null);
  /** The part of the cover chosen by hand. */
  const [coverFocus, setCoverFocus] = useState<{ id: string; focus: Focus } | null>(null);
  const [framing, setFraming] = useState(false);
  const [code, setCode] = useState('');
  const [codeOk, setCodeOk] = useState(false);
  const [guestOn, setGuestOn] = useState(false);
  const [guest, setGuest] = useState('');
  const [guestOk, setGuestOk] = useState(false);
  const [days, setDays] = useState(90);
  const [allowZip, setAllowZip] = useState(true);
  const [reminder, setReminder] = useState(true);
  const [emailLang, setEmailLang] = useState<'es' | 'en'>('es');
  const [look, setLook] = useState<Look>({ palette: ORIGINAL, header: DEFAULT_HEADER, icon: null });
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<Step>('folder');
  // what was typed by hand, which a folder never changes, and what the folder filled in
  const touched = useRef(new Set<Guess>());
  const [guessed, setGuessed] = useState<Guess[]>([]);
  const top = useRef<HTMLDivElement>(null);
  const [publishing, setPublishing] = useState<null | { id?: string; processed: number; total: number; status: string; err?: string | null }>(null);
  // A half-filled form asks before you leave; once publishing starts, leaving is fine
  useUnsavedGuard(!publishing && (!!name.trim() || !!folder || !!place.trim()));
  const poll = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => () => clearInterval(poll.current), []);

  useEffect(() => {
    if (!cover) return;
    let gone = false;
    // without an answer the cover goes out with the part found while publishing
    lookAtCover(cover).then((r) => !gone && r.ok && setSeen({ id: cover, ratio: r.ratio, focus: r.focus }), () => {});
    return () => void (gone = true);
  }, [cover]);
  const framed = coverFocus && coverFocus.id === cover ? coverFocus.focus : null;
  const saw = seen?.id === cover ? seen : null;
  // Drive usually knows the shape already, so the cuts change with the choice and only move when the subject is found
  const coverRatio = saw?.ratio ?? scan?.candidates.find((c) => c.id === cover)?.ratio;
  const coverImg = cover && coverRatio ? { src: `${thumb(cover)}&large`, w: Math.round(coverRatio * 1000), h: 1000, focus: framed ?? saw?.focus } : null;

  // what comes next starts at its top, never halfway down
  const toTop = () => {
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: 'start' });
  };

  const lastPick = useRef(0);
  const pickFolder = async (id: string, path: string[]) => {
    const pick = ++lastPick.current;
    setFolder(id);
    setFolderPath(path);
    setFolderErr('');
    setScan(null);
    setCover(null);
    setOut(new Set());
    setChapter('*');
    setScanning(true);
    const r = await scanFolder(id).catch(() => ({ ok: false as const, error: 'Drive didn’t answer. Try again.' }));
    // another folder was chosen while this one was being counted
    if (pick !== lastPick.current) return;
    setScanning(false);
    if (!r.ok) {
      setFolder(null);
      return setFolderErr(r.error);
    }
    setScan(r);
    if (r.photoCount) {
      const said = readFolderName(path.at(-1) ?? '', categories);
      const fill = { name: setName, eventDate: setEventDate, eventType: setEventType };
      const values = { name: said.name, eventDate: said.date, eventType: said.eventType };
      const did = (Object.keys(fill) as Guess[]).filter((k) => values[k] && !touched.current.has(k));
      // what an earlier folder filled in goes with it
      const blank = { name: '', eventDate: today(), eventType: 'wedding' };
      for (const k of Object.keys(fill) as Guess[]) if (!touched.current.has(k)) fill[k](values[k] || blank[k]);
      setGuessed(did);
    }
    if (r.photoCount) {
      setBrowsing(false);
      toTop();
    }
  };

  const guestReady = !guestOn || (guestOk && guest !== code);
  const done: Record<Step, boolean> = { folder: !!candidates.length, client: !!name.trim(), cover: !!cover, look: true, access: codeOk && guestReady };
  const missing = [
    !done.folder && { at: 'folder' as Step, name: all.length ? 'at least one photo' : 'the folder' },
    !done.client && { at: 'client' as Step, name: 'the names' },
    done.folder && !done.cover && { at: 'cover' as Step, name: 'the cover' },
    !codeOk && { at: 'access' as Step, name: 'the access code' },
    !guestReady && { at: 'access' as Step, name: 'the guest code' },
  ].filter((x) => !!x);
  const ready = !missing.length;
  const at = STEPS.findIndex((x) => x.id === step);
  const go = (to: Step) => {
    setStep(to);
    toTop();
  };
  const by = (k: Guess) => {
    touched.current.add(k);
    setGuessed((l) => l.filter((x) => x !== k));
  };

  const publish = async () => {
    if (!ready || !folder) return;
    setError('');
    setPublishing({ processed: 0, total: candidates.length, status: 'processing' });
    const r = await publishAlbum({
      name,
      eventType,
      eventDate,
      place,
      driveFolderId: folder,
      leftOut: [...out],
      coverDriveFileId: cover,
      coverFocus: framed,
      code,
      guestCode: guestOn ? guest : null,
      days,
      allowZip,
      reminder,
      emailLang,
      clientEmail: email,
      ...look,
    }).catch(() => ({ ok: false as const, error: 'No answer came back. Look in Albums whether it was created; if not, reload this page and try again.' }));
    if (!r.ok) {
      setPublishing(null);
      setError(r.error);
      return;
    }
    const id = r.id;
    setPublishing((p) => p && { ...p, id });
    poll.current = setInterval(async () => {
      const s = await albumProgress(id);
      if (!s) return;
      setPublishing({ id, processed: s.processed, total: s.total, status: s.status, err: s.error });
      if (s.status !== 'processing') clearInterval(poll.current);
    }, 900);
  };

  const expires = new Date(Date.now() + days * 864e5);
  const copy = (text: string, label: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${label} copied`),
      () => toast('Select and copy it manually'),
    );
  const pct = publishing ? Math.round((publishing.processed / Math.max(1, publishing.total)) * 100) : 0;

  const chapters = [...new Set(all.map((c) => c.chapter))].map((name) => ({ name, n: candidates.filter((c) => c.chapter === name).length }));
  const inView = chapter === '*' ? all : all.filter((c) => c.chapter === chapter);
  const anyOut = inView.some((c) => out.has(c.id));
  const toggle = (id: string) =>
    setOut((o) => {
      const next = new Set(o);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  /** The ones in view, all in or all out. */
  const putAll = (into: boolean) =>
    setOut((o) => {
      const next = new Set(o);
      for (const c of inView) into ? next.delete(c.id) : next.add(c.id);
      return next;
    });
  const withPhotos = chapters.filter((c) => c.name && c.n).length;
  const summary = [
    out.size ? `${candidates.length} of ${all.length} photos` : `${all.length} photo${all.length === 1 ? '' : 's'}`,
    `${withPhotos} chapter${withPhotos === 1 ? '' : 's'}`,
    gb(candidates.reduce((n, c) => n + c.size, 0)),
  ].join(', ');
  // the first ones, and always the one chosen
  const few = candidates.slice(0, FEW);
  const chosen = candidates.find((c) => c.id === cover);
  if (chosen && !few.includes(chosen)) few.splice(few.length - 1, 1, chosen);

  return (
    <div className="cols wizard" ref={top}>
      <nav className="wsteps" aria-label="Steps">
        {STEPS.map((x, i) => (
          <button key={x.id} type="button" aria-current={x.id === step ? 'step' : undefined} className={done[x.id] && (x.id !== 'look' || at > 3) ? 'ok' : ''} onClick={() => go(x.id)}>
            <i>{i + 1}</i>
            {x.name}
          </button>
        ))}
      </nav>
      <form className="cards" key={step} onSubmit={(e) => e.preventDefault()} autoComplete="off" noValidate>
        {step === 'folder' && (
          <Card title="Photos" hint={all.length && !browsing ? 'Every photo goes in the album except the ones you uncheck. Press one to take it out or put it back.' : 'Open the client’s folder and use it. Its subfolders become chapters, in the order of their names.'}>
            {folder && (
              <div className="picked">
                <b>{folderPath.slice(1).join(' / ')}</b>
                <small aria-live="polite">{scanning ? 'Counting photos…' : scan ? summary : ''}</small>
                {all.length > 0 && (
                  <button type="button" className="pill" onClick={() => setBrowsing(!browsing)}>
                    {browsing ? 'Keep this folder' : 'Change folder'}
                  </button>
                )}
                {scan && !scan.photoCount && <span className="fhint bad">No photos in this folder or its first level of subfolders. Open the folder of the event itself and use that one.</span>}
              </div>
            )}
            <Wrong>{folderErr}</Wrong>
            {all.length > 0 && !browsing ? (
              <>
                <div className="ptools">
                  {chapters.length > 1 && <Seg label="Chapter" value={chapter} onChange={setChapter} options={[{ id: '*', name: 'All', n: candidates.length }, ...chapters.map((c) => ({ id: c.name, name: c.name || 'Loose photos', n: c.n }))]} />}
                  <div className="acts">
                    <button type="button" className="copy" onClick={() => putAll(anyOut)}>
                      {anyOut ? 'Check all' : 'Uncheck all'}
                    </button>
                    {sizeButton}
                  </div>
                </div>
                <Sheet key={chapter} keeping big={big} photos={inView.map((c) => ({ ...c, thumb: thumb(c.id) }))} chosen={candidates.map((c) => c.id)} onPick={toggle} />
              </>
            ) : (
              <FolderBrowser selected={scan && !scan.photoCount ? null : folder} onPick={pickFolder} />
            )}
            {driveMode === 'mock' && <p className="small">Development: reading the sample folders on disk.</p>}
          </Card>
        )}

        {step === 'client' && (
          <Card title="Client and event" hint={guessed.length ? `Filled in from the folder: ${guessed.map((g) => SAID[g]).join(', ')}. Change anything that isn’t right.` : 'The client reads this in the gallery and in the email.'}>
            <Fields>
              <Text size="full" id="nm" label="Names" eg="Sofía & Andrés" maxLength={60} value={name} onChange={(v) => (by('name'), setName(v))} />
              <CategoryPicker id="ev" value={categoryOf(eventType, categories)} categories={categories} used={used} none={NO_CATEGORY} onPick={(c) => (by('eventType'), setEventType(c.id ?? OTHER.id))} />
              <Text id="dt" label="Date" type="date" value={eventDate} onChange={(v) => (by('eventDate'), setEventDate(v))} />
              <Text id="pl" label="Place" tag="optional" eg="Suchitoto, El Salvador" list="places" maxLength={80} value={place} onChange={setPlace} />
              <Text id="cem" label="Client’s email" tag="optional" type="email" list="cknown" eg="ana@gmail.com" maxLength={160} hint="Nothing is sent now." value={email} onChange={setEmail} />
              <Choice size="l" label="Language of the emails" options={LANGS} value={emailLang} onChange={setEmailLang} />
            </Fields>
            <datalist id="places">
              {places.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <datalist id="cknown">
              {[...new Map(clients.filter((c) => c.email).map((c) => [c.email, c])).values()].map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name}
                </option>
              ))}
            </datalist>
          </Card>
        )}

        {step === 'cover' && (
          <Card
            title="Cover"
            hint="It develops out of black when the client opens the gallery."
            aside={
              candidates.length > FEW && (
                <button type="button" className="pill" onClick={() => setChoosing(true)}>
                  See all {candidates.length}
                </button>
              )
            }
          >
            {coverImg && (
              <div className="covernow">
                <CoverCuts img={coverImg} onPress={() => setFraming(true)} />
                <div>
                  <span className="small">How it opens. If it cuts what matters, choose the part that shows.</span>
                  <button type="button" className="pill" onClick={() => setFraming(true)}>
                    Choose what shows
                  </button>
                </div>
              </div>
            )}
            {few.length ? <Sheet photos={few.map((c) => ({ ...c, thumb: thumb(c.id) }))} chosen={cover ? [cover] : []} onPick={setCover} /> : <p className="small">{scanning ? 'Reading the folder…' : all.length ? 'Check at least one photo first, in Photos.' : 'Choose the folder first, in Photos.'}</p>}
          </Card>
        )}

        {step === 'look' && (
          <Card title="Look" hint="How the client’s gallery is dressed. You can change it after publishing.">
            <LookPicker value={look} onChange={setLook} name={name} saved={palettes} toast={toast} />
          </Card>
        )}

        {step === 'access' && (
          <Card title="Access and delivery">
            <Fields>
              <CodeField
                id="ncode"
                size="l"
                label="Access code"
                placeholder="SOFI22"
                idle="6 letters or numbers that no other album has."
                from={name}
                value={code}
                onChange={(v, s) => {
                  setCode(v);
                  setCodeOk(s.ok);
                }}
              />
              {guestOn && (
                <CodeField
                  id="gcode"
                  size="l"
                  label="Guest code"
                  placeholder="FAMI22"
                  idle="Guests see and heart photos, but don’t download."
                  from={name}
                  bad={guest && guest === code ? 'Use a different code from the client’s.' : undefined}
                  value={guest}
                  onChange={(v, s: CodeStatus) => {
                    setGuest(v);
                    setGuestOk(s.ok);
                  }}
                />
              )}
              <Choice
                size="full"
                label="Days it stays open"
                hint={`Until ${fmt(expires)}, if you publish today.`}
                options={[
                  { id: 30, name: '30' },
                  { id: 60, name: '60' },
                  { id: 90, name: '90' },
                  { id: 180, name: '180' },
                ]}
                value={days}
                onChange={setDays}
              />
              <Switch size="m" label="Guest code" hint="A second code, only to look." on={guestOn} set={setGuestOn} />
              <Switch size="m" label="Download all" hint="The gallery as ZIP files." on={allowZip} set={setAllowZip} />
              <Switch size="m" label="Reminder email" hint="7 days before it closes, if you sent it by email." on={reminder} set={setReminder} />
            </Fields>
          </Card>
        )}
        <Wrong>{error}</Wrong>
      </form>

      <aside className="side">
        <PalettePreview
          colors={look.palette}
          name={name}
          photo={cover ? thumb(cover) : undefined}
          photoAt={coverImg ? focusPosition(coverImg) : undefined}
          shots={candidates.slice(0, 3).map((c) => thumb(c.id))}
          count={scan ? candidates.length : undefined}
          chapter={chapters.find((c) => c.name && c.n)?.name}
          header={look.header}
          icon={<GalleryIcon icon={look.icon} palette={look.palette} flat />}
          line={[place.trim() || 'Place', scan ? `${candidates.length} photographs` : 'its photographs'].join('. ')}
        />
      </aside>

      <div className="savebar on wbar">
        <button type="button" className="pill quiet" disabled={at === 0} onClick={() => go(STEPS[at - 1].id)}>
          Back
        </button>
        <span className="need">
          {ready ? (
            'Everything is ready'
          ) : (
            <>
              Missing{' '}
              {missing.map((m, i) => (
                <span key={m.name}>
                  {i > 0 && ', '}
                  <button type="button" className="linkish" onClick={() => go(m.at)}>
                    {m.name}
                  </button>
                </span>
              ))}
            </>
          )}
        </span>
        <div className="acts">
          {at < STEPS.length - 1 && (
            <button type="button" className={ready ? 'pill' : 'pill solid'} onClick={() => go(STEPS[at + 1].id)}>
              Next
            </button>
          )}
          {(ready || at === STEPS.length - 1) && (
            <button type="button" className="pill solid" disabled={!ready || !!publishing} onClick={publish}>
              Publish album
            </button>
          )}
        </div>
      </div>

      {publishing && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Publishing album">
          <div className={`sheet${publishing.status === 'live' ? ' won' : ''}`}>
            {publishing.status === 'processing' || !publishing.id ? (
              <>
                <h3>Publishing</h3>
                <p className="small">
                  {pct < 95 ? 'Reading the originals from Drive, making web previews, stripping location data' : 'Saving the album'}
                </p>
                <div className="prog">
                  <i style={{ width: `${pct}%` }} />
                </div>
                <div className="row small">
                  <span>
                    {publishing.processed} of {publishing.total} photos
                  </span>
                  <span>{pct}%</span>
                </div>
                <p className="small">You can leave this page; publishing continues in the background.</p>
                <div className="acts">
                  {publishing.id && (
                    <a className="pill" href={`/studio/albums/${publishing.id}`}>
                      Open album
                    </a>
                  )}
                  <a className="pill quiet" href="/studio">
                    Back to albums
                  </a>
                </div>
              </>
            ) : (
              <>
                <h3>{publishing.status === 'error' ? `${name} needs attention` : `${name} is live`}</h3>
                {publishing.err ? (
                  <p className="err">{publishing.err}</p>
                ) : (
                  <p className="small">
                    {sentTo ? `Sent to ${sentTo}. ` : ''}The code works until {fmt(expires)}.
                  </p>
                )}
                <div className="codebox">
                  <span className="code">{code}</span>
                </div>
                <div className="acts">
                  {!publishing.err && !sentTo && (
                    <button className="pill solid" onClick={() => setMailing(true)}>
                      Send to the client
                    </button>
                  )}
                  <button className="pill" onClick={() => copy(code, 'Code')}>
                    Copy code
                  </button>
                  <button className="pill" onClick={() => router.push(`/studio/albums/${publishing.id}`)}>
                    Open album
                  </button>
                  <button className="pill quiet" onClick={() => router.push('/studio')}>
                    Back to albums
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {choosing && <PhotoChooser title="Choose the cover" value={cover} photos={candidates.map((c) => ({ ...c, thumb: thumb(c.id) }))} onPick={setCover} onClose={() => setChoosing(false)} />}
      {framing && coverImg && cover && <CoverDialog img={coverImg} onFocus={(focus) => setCoverFocus({ id: cover, focus })} onAuto={framed ? () => setCoverFocus(null) : undefined} onClose={() => setFraming(false)} />}
      {mailing && publishing?.id && (
        <MailComposer
          target={{ kind: 'delivery', id: publishing.id, note: '' }}
          to={email.trim()}
          clients={clients}
          onClose={() => setMailing(false)}
          onSent={(to) => {
            setMailing(false);
            setSentTo(to);
            toast(`Sent to ${to}`);
          }}
        />
      )}
      {Toast}
    </div>
  );
}
