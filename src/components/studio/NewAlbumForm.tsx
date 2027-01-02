'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { albumProgress, lookAtCover, publishAlbum, scanFolder } from '@/app/studio/actions';
import { isLocalUrl } from '@/lib/email/frame';
import { deliveryChat } from '@/lib/email/delivery';
import { accessUrl } from '@/lib/gallery-link';
import { whatsappLink } from '@/lib/pricing';
import { fmt, gb, local } from '@/lib/studio-format';
import { readFolderName } from '@/lib/folder-name';
import { categoryOf, NO_CATEGORY, OTHER, type Category } from '@/lib/categories';
import { DEFAULT_HEADER } from '@/lib/gallery-look';
import type { Focus } from '@/lib/content-types';
import { focusPosition } from '@/lib/site-images';
import type { KnownClient } from '@/lib/mail-types';
import { ORIGINAL, paletteName, type NamedPalette } from '@/lib/palette';
import { SymArrowBack, SymArrowForward, SymCheck, SymContentCopy, SymCrop, SymError, SymFolder, SymPublish, SymSend, SymSync, SymWhatsapp } from '@/components/m3/icons';
import { BACK, FORWARD } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';
import { WavyRing } from '@/components/m3/Wavy';
import { CategoryPicker } from './CategoryPicker';
import { GalleryIcon, LookPicker, type Look } from './LookPicker';
import { CoverCuts, CoverDialog } from './CoverFrame';
import { CodeField, type CodeStatus } from './CodeField';
import { driveThumb as thumb, FolderBrowser } from './FolderBrowser';
import { PalettePreview } from './PalettePicker';
import { MailComposer } from './MailComposer';
import { Chips } from './Find';
import { Card, Choice, Fields, LANGS, Switch, Text, Wrong } from './form';
import { from } from './Tabs';
import { PhotoChooser, Sheet, useBig } from './photos';
import { useUnsavedGuard } from './SaveBar';

type Scan = Extract<Awaited<ReturnType<typeof scanFolder>>, { ok: true }>;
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

export function NewAlbumForm({ siteUrl, driveMode, categories, used, palettes, clients, places }: { siteUrl: string; driveMode: string; categories: Category[]; /** the ones albums already have */ used: Category[]; palettes: NamedPalette[]; clients: KnownClient[]; /** of earlier albums */ places: string[] }) {
  const toast = useSnack();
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
  const top = useRef<HTMLElement>(null);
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
    from(top.current, STEPS.findIndex((x) => x.id === to) - at);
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
  const photosSaid = out.size ? `${candidates.length} of ${all.length} photos` : `${all.length} photo${all.length === 1 ? '' : 's'}`;
  const summary = [photosSaid, `${withPhotos} chapter${withPhotos === 1 ? '' : 's'}`, gb(candidates.reduce((n, c) => n + c.size, 0))].join(', ');
  /** What each step has so far, said under its name. */
  const said: Record<Step, string> = {
    folder: scanning ? 'Counting…' : all.length ? photosSaid : 'Choose the folder',
    client: name.trim() || 'Write the names',
    cover: !cover ? 'After the photos' : cover === coverPick ? 'Chosen' : 'The first photo',
    look: paletteName(look.palette, palettes),
    access: !codeOk ? 'Write a code' : guestReady ? (guestOn ? `${code}, ${guest}` : code) : 'Write the guest code',
  };
  // Next leads on once the step has what it needs; until then the button of the step itself does
  const onward = done[step] && !(step === 'folder' && browsing);
  // the first ones, and always the one chosen
  const few = candidates.slice(0, FEW);
  const chosen = candidates.find((c) => c.id === cover);
  if (chosen && !few.includes(chosen)) few.splice(few.length - 1, 1, chosen);

  return (
    <>
      <nav className="ch-steps" aria-label="Steps" ref={top}>
        {STEPS.map((x, i) => {
          const ok = done[x.id] && (x.id !== 'look' || at > 3);
          return (
            <button key={x.id} type="button" className={`m-state${ok ? ' ok' : ''}`} aria-current={x.id === step ? 'step' : undefined} onClick={() => go(x.id)}>
              <i>{ok ? <SymCheck /> : i + 1}</i>
              <span>
                <b>{x.name}</b>
                <small>{said[x.id]}</small>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="s-cols ch-make" data-step={step}>
        <form className="s-stack ch-step" key={step} onSubmit={(e) => e.preventDefault()} autoComplete="off" noValidate>
          {step === 'folder' && (
            <Card title="Photos" hint={all.length && !browsing ? 'Every photo goes in the album except the ones you uncheck. Press one to take it out or put it back.' : 'Open the client’s folder and use it. Its subfolders become chapters, in the order of their names.'}>
              {folder && (
                <div className="ch-folder ch-used">
                  <SymFolder fill />
                  <span className="grow">
                    <b>{folderPath.slice(1).join(' / ')}</b>
                    <small aria-live="polite">{scanning ? 'Counting photos…' : scan ? summary : ''}</small>
                  </span>
                  {all.length > 0 && (
                    <button type="button" className="m-btn tonal m-state" onClick={() => setBrowsing(!browsing)}>
                      {!browsing && <SymSync />}
                      {browsing ? 'Keep this folder' : 'Change folder'}
                    </button>
                  )}
                </div>
              )}
              {scan && !scan.photoCount && <Wrong>No photos in this folder or its first level of subfolders. Open the folder of the event itself and use that one.</Wrong>}
              <Wrong>{folderErr}</Wrong>
              {all.length > 0 && !browsing ? (
                <>
                  <div className="s-tools ch-tools">
                    {chapters.length > 1 && <Chips label="Chapter" value={chapter} onChange={setChapter} options={[{ id: '*', name: 'All', n: candidates.length }, ...chapters.map((c) => ({ id: c.name, name: c.name || 'Loose photos', n: c.n || undefined }))]} />}
                    <div className="s-acts s-size">
                      <button type="button" className="m-btn text m-state" onClick={() => putAll(anyOut)}>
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
              {driveMode === 'mock' && <p className="t-body-s muted">Development: reading the sample folders on disk.</p>}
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
              hint="The first photo the client sees when the gallery opens, and the one of the email."
              aside={
                candidates.length > FEW && (
                  <button type="button" className="m-btn tonal m-state" onClick={() => setChoosing(true)}>
                    See all {candidates.length}
                  </button>
                )
              }
            >
              {coverImg && (
                <div className="ch-cover">
                  <CoverCuts img={coverImg} onPress={() => setFraming(true)} />
                  <div>
                    <p className="t-body-m muted">How it opens. If it cuts what matters, choose the part that shows.</p>
                    <button type="button" className="m-btn tonal m-state" onClick={() => setFraming(true)}>
                      <SymCrop />
                      Choose what shows
                    </button>
                  </div>
                </div>
              )}
              {few.length ? <Sheet photos={few.map((c) => ({ ...c, thumb: thumb(c.id) }))} chosen={cover ? [cover] : []} onPick={setCover} /> : <p className="t-body-l muted">{scanning ? 'Reading the folder…' : all.length ? 'Check at least one photo first, in Photos.' : 'Choose the folder first, in Photos.'}</p>}
            </Card>
          )}

          {step === 'look' && (
            <Card title="Look" hint="How the client’s gallery is dressed. You can change it after publishing.">
              <LookPicker value={look} onChange={setLook} name={name} saved={palettes} toast={toast} />
            </Card>
          )}

          {step === 'access' && (
            <Card title="Access and delivery" hint="What the client needs to get in, and for how long.">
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

        <aside className="s-side" aria-label="Preview">
          <PalettePreview
            colors={look.palette}
            name={name}
            photo={cover ? thumb(cover) : undefined}
            photoAt={coverImg ? focusPosition(coverImg) : undefined}
            shots={candidates.slice(0, 6).map((c) => thumb(c.id))}
            count={scan ? candidates.length : undefined}
            chapter={chapters.find((c) => c.name && c.n)?.name}
            header={look.header}
            icon={<GalleryIcon icon={look.icon} palette={look.palette} flat />}
            line={[place.trim() || 'Place', scan ? `${candidates.length} photographs` : 'Its photographs'].join('. ')}
          />
        </aside>
      </div>

      <div className="s-save on ch-foot" role="region" aria-label="Go on">
        <button type="button" className="m-btn text m-state back" disabled={at === 0} aria-label="Back" onClick={() => go(STEPS[at - 1].id)}>
          <SymArrowBack />
          <span>Back</span>
        </button>
        <p className={ready ? 'ready' : undefined}>
          {ready ? (
            'Everything is ready'
          ) : (
            <>
              Missing{' '}
              {missing.map((m, i) => (
                <span key={m.name}>
                  {i > 0 && ', '}
                  <button type="button" onClick={() => go(m.at)}>
                    {m.name}
                  </button>
                </span>
              ))}
            </>
          )}
        </p>
        <div className="s-acts">
          {at < STEPS.length - 1 && (
            <button type="button" className={`m-btn m-state${ready || !onward ? ' tonal' : ''}`} onClick={() => go(STEPS[at + 1].id)}>
              Next
              <SymArrowForward />
            </button>
          )}
          {(ready || at === STEPS.length - 1) && (
            <button type="button" className="m-btn m-state" disabled={!ready || !!publishing} onClick={publish}>
              <SymPublish />
              Publish album
            </button>
          )}
        </div>
      </div>

      {publishing && (
        <Publishing
          {...publishing}
          name={name}
          photo={cover ? thumb(cover) : undefined}
          photoAt={coverImg ? focusPosition(coverImg) : undefined}
          code={code}
          url={accessUrl(siteUrl, emailLang, code)}
          chat={isLocalUrl(siteUrl) ? undefined : whatsappLink('', deliveryChat({ lang: emailLang, code, link: null, until: local(expires) }, siteUrl))}
          until={fmt(expires)}
          sentTo={sentTo}
          onMail={() => setMailing(true)}
        />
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
    </>
  );
}

/** Over the page from the moment it is published: how far it is, and then everything to hand it over. */
function Publishing({ id, processed, total, status, err, name, photo, photoAt, code, url, chat, until, sentTo, onMail }: { id?: string; processed: number; total: number; status: string; err?: string | null; name: string; photo?: string; photoAt?: string; code: string; /** opens the gallery without typing the code */ url: string; /** to WhatsApp, when the site has a public address */ chat?: string; until: string; sentTo: string; onMail: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const toast = useSnack();
  useEffect(() => box.current?.showModal(), []);
  const copy = (text: string, label: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${label} copied`),
      () => toast('Select and copy it manually'),
    );
  const going = status === 'processing' || !id;
  const failed = !going && status === 'error';
  const part = going ? processed / Math.max(1, total) : 1;
  const pct = Math.round(part * 100);
  const albums = (
    <Link className="m-btn text m-state" href="/studio" transitionTypes={BACK}>
      Back to albums
    </Link>
  );
  const open = (look: string) =>
    id && (
      <Link className={`m-btn m-state ${look}`} href={`/studio/albums/${id}`} transitionTypes={FORWARD}>
        Open album
      </Link>
    );
  return (
    <dialog ref={box} className="s-dlg ch-pub" aria-label="Publishing album" onCancel={(e) => e.preventDefault()} onClose={(e) => e.target === box.current && box.current.showModal()}>
      <div className="s-dbody">
        <div className={`orb${going ? '' : failed ? ' bad' : ' won'}`}>
          {photo && <img src={photo} alt="" style={{ objectPosition: photoAt }} />}
          {going ? <WavyRing value={part} size={208} width={8} waves={22} label="Photos ready" /> : <i>{failed ? <SymError fill /> : <SymCheck />}</i>}
        </div>
        {going ? (
          <>
            <div>
              <h2 className="t-headline-m em">Publishing</h2>
              <p className="t-title-m" aria-live="polite">
                {processed} of {total} photos, {pct}%
              </p>
            </div>
            <p className="t-body-m muted">{pct < 95 ? 'Reading the originals from Drive, making web previews, stripping location data.' : 'Saving the album.'} You can leave this page; publishing continues in the background.</p>
            <div className="s-acts">
              {open('tonal')}
              {albums}
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="t-headline-m em">{failed ? `${name} needs attention` : `${name} is live`}</h2>
              {!err && (
                <p className="t-body-l muted">
                  {sentTo ? `Sent to ${sentTo}. ` : ''}The code works until {until}.
                </p>
              )}
            </div>
            <Wrong>{err}</Wrong>
            <div className="m-list">
              {[
                { label: 'Code', text: code, big: true },
                { label: 'Link', text: url, big: false },
              ].map((x) => (
                <button key={x.label} type="button" className="m-item m-state" aria-label={`Copy the ${x.label.toLowerCase()}: ${x.text}`} onClick={() => copy(x.text, x.label)}>
                  <span className="grow">
                    <small>{x.label}</small>
                    <b className={x.big ? 't-headline-s em' : undefined}>{x.text}</b>
                  </span>
                  <SymContentCopy />
                </button>
              ))}
            </div>
            {!failed && !chat && <p className="t-body-s muted">This site has no public address yet (Settings, Site address), so the link only opens on this computer.</p>}
            <div className="s-acts">
              {!err && !sentTo && (
                <button type="button" className="m-btn m-state" onClick={onMail}>
                  <SymSend />
                  Send to the client
                </button>
              )}
              {!failed && chat && (
                <a className="m-btn tonal m-state" href={chat} target="_blank" rel="noopener noreferrer">
                  <SymWhatsapp />
                  WhatsApp
                </a>
              )}
              {open(err || sentTo ? '' : 'tonal')}
              {albums}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
