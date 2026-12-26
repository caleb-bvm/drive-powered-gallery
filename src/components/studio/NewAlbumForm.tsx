'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { albumProgress, publishAlbum, scanFolder } from '@/app/studio/actions';
import { fmt, gb } from '@/lib/studio-format';
import type { Category } from '@/lib/categories';
import { DEFAULT_HEADER } from '@/lib/gallery-look';
import type { KnownClient } from '@/lib/mail-types';
import { ORIGINAL, type NamedPalette } from '@/lib/palette';
import { CategorySelect } from './CategorySelect';
import { GalleryIcon, LookPicker, type Look } from './LookPicker';
import { CodeField, type CodeStatus } from './CodeField';
import { FolderBrowser } from './FolderBrowser';
import { PalettePreview } from './PalettePicker';
import { MailComposer } from './MailComposer';
import { Card, Choice, Fields, LANGS, Switch, Text, Wrong } from './form';
import { PhotoChooser } from './photos';
import { useToast } from './Toast';
import { useUnsavedGuard } from './SaveBar';

type Scan = Extract<Awaited<ReturnType<typeof scanFolder>>, { ok: true }>;
const thumb = (id: string) => `/api/studio/thumb?id=${encodeURIComponent(id)}`;
/** Covers offered in the form itself; the rest open in a window. */
const FEW = 9;
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export function NewAlbumForm({ driveMode, categories, palettes, clients }: { driveMode: string; categories: Category[]; palettes: NamedPalette[]; clients: KnownClient[] }) {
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
  const [cover, setCover] = useState<string | null>(null);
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
  const [publishing, setPublishing] = useState<null | { id?: string; processed: number; total: number; status: string; err?: string | null }>(null);
  // A half-filled form asks before you leave; once publishing starts, leaving is fine
  useUnsavedGuard(!publishing && (!!name.trim() || !!folder || !!place.trim()));
  const poll = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => () => clearInterval(poll.current), []);

  const pickFolder = async (id: string, path: string[]) => {
    setFolder(id);
    setFolderPath(path);
    setFolderErr('');
    setScan(null);
    setCover(null);
    setScanning(true);
    const r = await scanFolder(id);
    setScanning(false);
    if (!r.ok) return setFolderErr(r.error);
    setScan(r);
    setCover(r.candidates[0]?.id ?? null);
  };

  const guestReady = !guestOn || (guestOk && guest !== code);
  const checks: [boolean, string, string][] = [
    [!!name.trim(), 'Names', 'client'],
    [!!scan?.photoCount, 'Drive folder', 'folder'],
    [!!cover, 'Cover photo', 'cover'],
    [codeOk, 'Access code', 'access'],
    ...(guestOn ? ([[guestReady, 'Guest code', 'access']] as [boolean, string, string][]) : []),
  ];
  const ready = checks.every((c) => c[0]);

  const publish = async () => {
    if (!ready || !folder) return;
    setError('');
    setPublishing({ processed: 0, total: scan?.photoCount ?? 0, status: 'processing' });
    const r = await publishAlbum({
      name,
      eventType,
      eventDate,
      place,
      driveFolderId: folder,
      coverDriveFileId: cover,
      code,
      guestCode: guestOn ? guest : null,
      days,
      allowZip,
      reminder,
      emailLang,
      clientEmail: email,
      ...look,
    });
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

  const candidates = scan?.candidates ?? [];
  // the first ones, and always the one chosen
  const few = candidates.slice(0, FEW);
  const chosen = candidates.find((c) => c.id === cover);
  if (chosen && !few.includes(chosen)) few.splice(few.length - 1, 1, chosen);

  return (
    <div className="cols steps">
      <form className="cards" onSubmit={(e) => e.preventDefault()} autoComplete="off" noValidate>
        <Card n={1} id="client" title="Client and event" hint="The client reads this when the gallery opens and in the email.">
          <Fields>
            <Text wide id="nm" label="Names" placeholder="Sofía & Andrés" maxLength={60} value={name} onChange={setName} />
            <CategorySelect id="ev" value={eventType} categories={categories} onChange={setEventType} />
            <Text id="dt" label="Date" type="date" value={eventDate} onChange={setEventDate} />
            <Text id="pl" label="Place" placeholder="Suchitoto, El Salvador" maxLength={80} value={place} onChange={setPlace} />
            <Text id="cem" label="Client’s email, optional" type="email" list="cknown" placeholder="ana@gmail.com" maxLength={160} hint="Nothing is sent now." value={email} onChange={setEmail} />
          </Fields>
          <datalist id="cknown">
            {[...new Map(clients.filter((c) => c.email).map((c) => [c.email, c])).values()].map((c) => (
              <option key={c.email} value={c.email}>
                {c.name}
              </option>
            ))}
          </datalist>
        </Card>

        <Card n={2} id="folder" title="Photos" hint="Open the client’s folder in Drive and use it. Its subfolders become chapters; start their names with a number, “01 Preparativos”, to set the order.">
          <FolderBrowser selected={folder} onPick={pickFolder} />
          <Wrong>{folderErr}</Wrong>
          {folder && (
            <div className="picked">
              <span className="lbl">Folder of this album</span>
              <b>{folderPath.slice(1).join(' / ')}</b>
              <small>{scanning ? 'Counting photos…' : scan ? `${scan.photoCount} photos, ${scan.chapters.length} chapters, ${gb(scan.totalBytes)}` : ''}</small>
              {scan && !scan.photoCount && <span className="fhint bad">No photos in this folder or its first level of subfolders. Open the folder of the event itself and use that one.</span>}
            </div>
          )}
          {scan && scan.chapters.length > 0 && (
            <div className="chaps">
              <span className="lbl">Chapters</span>
              {scan.chapters.map((c) => (
                <span key={c.name}>
                  {c.name}
                  <em>{c.count}</em>
                </span>
              ))}
            </div>
          )}
          {driveMode === 'mock' && <p className="small">Development: reading the sample folders on disk.</p>}
        </Card>

        <Card
          n={3}
          id="cover"
          title="Cover"
          hint="The photo that develops out of black when the client opens the gallery."
          aside={
            candidates.length > FEW && (
              <button type="button" className="pill" onClick={() => setChoosing(true)}>
                See all {candidates.length}
              </button>
            )
          }
        >
          {few.length ? (
            <div className="shots">
              {few.map((c) => (
                <div key={c.id} className="cell">
                  <button type="button" className="shot" aria-pressed={cover === c.id} aria-label={`Use ${c.name} as cover`} title={c.name} onClick={() => setCover(c.id)}>
                    <img src={thumb(c.id)} alt="" loading="lazy" />
                    {cover === c.id && <em>Cover</em>}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="small">{scanning ? 'Reading the folder…' : 'Choose the folder first.'}</p>
          )}
        </Card>

        <Card n={4} id="look" title="Look" hint="How the client’s gallery is dressed. You can change all of it after publishing.">
          <LookPicker value={look} onChange={setLook} name={name} photo={cover ? thumb(cover) : undefined} saved={palettes} toast={toast} bare />
        </Card>

        <Card n={5} id="access" title="Access and delivery">
          <Fields>
            <CodeField
              id="ncode"
              label="Access code"
              placeholder="SOFI22"
              idle="6 letters or numbers that no other album has."
              value={code}
              onChange={(v, s) => {
                setCode(v);
                setCodeOk(s.ok);
              }}
            />
            {guestOn && (
              <CodeField
                id="gcode"
                label="Guest code"
                placeholder="FAMI22"
                idle="Guests see and heart photos, but don’t download."
                bad={guest && guest === code ? 'Use a different code from the client’s.' : undefined}
                value={guest}
                onChange={(v, s: CodeStatus) => {
                  setGuest(v);
                  setGuestOk(s.ok);
                }}
              />
            )}
          </Fields>
          <Fields>
            <Choice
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
            <Choice label="Language of the emails" options={LANGS} value={emailLang} onChange={setEmailLang} />
          </Fields>
          <div>
            <Switch label="Guest code" hint="A second code, only to look, for family and friends." on={guestOn} set={setGuestOn} />
            <Switch label="Download all" hint="The whole gallery as ZIP files of about 2 GB." on={allowZip} set={setAllowZip} />
            <Switch label="Reminder email" hint="Goes on its own 7 days before the gallery closes, if you sent it by email." on={reminder} set={setReminder} />
          </div>
        </Card>
      </form>

      <aside className="side">
        <PalettePreview
          colors={look.palette}
          name={name}
          photo={cover ? thumb(cover) : undefined}
          header={look.header}
          icon={<GalleryIcon icon={look.icon} palette={look.palette} />}
          line={[place.trim() || 'Place', scan ? `${scan.photoCount} photographs` : 'its photographs'].join('. ')}
        />
        <ul className="check">
          {checks.map(([v, l, at]) => (
            <li key={l} className={v ? 'ok' : ''}>
              <a href={`#${at}`}>
                {l}
                <span>{v ? 'Ready' : 'Missing'}</span>
              </a>
            </li>
          ))}
        </ul>
        <Wrong>{error}</Wrong>
        <button className="pill solid" disabled={!ready || !!publishing} onClick={publish}>
          Publish album
        </button>
      </aside>

      {publishing && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Publishing album">
          <div className="sheet">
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
