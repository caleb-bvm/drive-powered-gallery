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
import { LookPicker, type Look } from './LookPicker';
import { CodeField, type CodeStatus } from './CodeField';
import { FolderBrowser } from './FolderBrowser';
import { MailComposer } from './MailComposer';
import { useToast } from './Toast';
import { useUnsavedGuard } from './SaveBar';

type Scan = Extract<Awaited<ReturnType<typeof scanFolder>>, { ok: true }>;
const thumb = (id: string) => `/api/studio/thumb?id=${encodeURIComponent(id)}`;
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
  const coverName = scan?.candidates.find((c) => c.id === cover)?.name;

  return (
    <div className="cols steps">
      <form onSubmit={(e) => e.preventDefault()} autoComplete="off" noValidate>
        <section className="step" id="client">
          <h2>Client and event</h2>
          <p>Shown on the reveal and in the delivery email.</p>
          <div className="fgrid">
            <div className="f wide">
              <label htmlFor="nm">Names on the reveal</label>
              <input id="nm" placeholder="Sofía & Andrés" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="ev">Category</label>
              <CategorySelect id="ev" value={eventType} categories={categories} onChange={setEventType} />
            </div>
            <div className="f">
              <label htmlFor="dt">Date</label>
              <input id="dt" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </div>
            <div className="f wide">
              <label htmlFor="pl">Place</label>
              <input id="pl" placeholder="Suchitoto, El Salvador" maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} />
            </div>
            <div className="f wide">
              <label htmlFor="cem">Client’s email, optional</label>
              <input id="cem" type="email" list="cknown" placeholder="ana@gmail.com" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} />
              <datalist id="cknown">
                {clients
                  .filter((c) => c.email)
                  .map((c) => (
                    <option key={c.email} value={c.email}>
                      {c.name}
                    </option>
                  ))}
              </datalist>
              <span className="fhint">Nothing is sent now. You see the email first and send it when the gallery is ready.</span>
            </div>
          </div>
        </section>

        <section className="step" id="folder">
          <h2>Drive folder</h2>
          <p>
            Browse your photo library and open the folder with this client&apos;s photos. Photos directly inside it and in its
            subfolders are used; subfolders become chapters (start their names with a number, &quot;01 Preparativos&quot;, to set
            the order).
            {driveMode === 'mock' && ' (Development: reading the sample folders on disk.)'}
          </p>
          <FolderBrowser selected={folder} onPick={pickFolder} />
          {folderErr && <p className="err">{folderErr}</p>}
          {folder && (
            <div className="picked">
              <span className="lbl">Album folder</span>
              <b>{folderPath.slice(1).join(' / ')}</b>
              <small>
                {scanning
                  ? 'Counting photos…'
                  : scan
                    ? `${scan.photoCount} photos, ${scan.chapters.length} chapters, ${gb(scan.totalBytes)}`
                    : ''}
              </small>
              {scan && !scan.photoCount && (
                <p className="small hint bad">
                  No photos in this folder or its first level of subfolders. Open the event folder itself and use that one.
                </p>
              )}
            </div>
          )}
          {scan && scan.chapters.length > 0 && (
            <div className="chaps">
              <span className="lbl">Chapters found</span>
              {scan.chapters.map((c) => (
                <span key={c.name}>
                  {c.name}
                  <em>{c.count}</em>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="step" id="cover">
          <h2>Cover</h2>
          <p>The photo that develops out of black when the client opens the gallery.</p>
          {!scan ? (
            <p className="small">Choose a folder first.</p>
          ) : (
            <CoverPicker key={folder ?? ''} candidates={scan.candidates} cover={cover} onPick={setCover} />
          )}
        </section>

        <section className="step" id="look">
          <h2>Look</h2>
          <p>How the client&apos;s gallery is dressed: its colours, the animation of the name and its icon. You can change all of it after publishing.</p>
          <LookPicker value={look} onChange={setLook} name={name} photo={cover ? thumb(cover) : undefined} saved={palettes} toast={toast} />
        </section>

        <section className="step" id="access">
          <h2>Access</h2>
          <p>Write the code the client will type: 6 letters or numbers, different from every other album.</p>
          <CodeField
            id="ncode"
            label="Access code"
            placeholder="SOFI22"
            value={code}
            onChange={(v, s) => {
              setCode(v);
              setCodeOk(s.ok);
            }}
          />
          <div className="f">
            <span className="lbl">Gallery stays open</span>
            <div className="seg">
              {[
                [30, '30 days'],
                [60, '60 days'],
                [90, '90 days'],
                [180, '6 months'],
              ].map(([d, l]) => (
                <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d as number)}>
                  {l}
                </button>
              ))}
            </div>
            <p className="small">
              Closes on {fmt(expires)} if you publish today.
            </p>
          </div>
          <div>
            <Toggle label='Allow "Download all"' hint="Full ZIP in parts of about 2 GB" on={allowZip} set={setAllowZip} />
            <Toggle label="Guest code" hint="A second, view-only code for family and friends" on={guestOn} set={setGuestOn} />
            {guestOn && (
              <div className="togglebody">
                <CodeField
                  id="gcode"
                  label="Guest code"
                  placeholder="FAMI22"
                  idle="Guests can look and heart favourites, but not download."
                  value={guest}
                  onChange={(v, s: CodeStatus) => {
                    setGuest(v);
                    setGuestOk(s.ok);
                  }}
                />
                {guest && guest === code && <p className="small hint bad">Use a different code from the client&apos;s.</p>}
              </div>
            )}
            <Toggle label="Reminder email" hint="Goes on its own 7 days before the gallery closes, if you sent it by email" on={reminder} set={setReminder} />
          </div>
          <div className="f">
            <span className="lbl">Email language</span>
            <div className="seg">
              <button type="button" aria-pressed={emailLang === 'es'} onClick={() => setEmailLang('es')}>
                Español
              </button>
              <button type="button" aria-pressed={emailLang === 'en'} onClick={() => setEmailLang('en')}>
                English
              </button>
            </div>
          </div>
        </section>
      </form>

      <aside className="side">
        <div className="preview">
          <div className="pv" style={cover ? { backgroundImage: `url(${thumb(cover)})` } : undefined}>
            <h3>{name.trim() || 'Client names'}</h3>
            <p>{scan ? `${place.trim() || 'Place'}. ${scan.photoCount} photographs.` : 'Pick a folder to see the photo count'}</p>
          </div>
          <div className="cap">How the reveal will look{coverName ? `: ${coverName}` : ''}</div>
        </div>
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
        {error && <p className="err">{error}</p>}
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

function Toggle({ label, hint, on, set }: { label: string; hint: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="toggle">
      <span>
        {label}
        <small>{hint}</small>
      </span>
      <button type="button" className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} />
    </div>
  );
}

const PAGE = 60;

function CoverPicker({
  candidates,
  cover,
  onPick,
}: {
  candidates: { id: string; name: string; chapter: string }[];
  cover: string | null;
  onPick: (id: string) => void;
}) {
  const chapters = [...new Set(candidates.map((c) => c.chapter))];
  const [chapter, setChapter] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const list = chapter === null ? candidates : candidates.filter((c) => c.chapter === chapter);
  const pick = (c: string | null) => {
    setChapter(c);
    setShown(PAGE);
  };
  return (
    <>
      {chapters.length > 1 && (
        <div className="seg covtabs">
          <button type="button" aria-pressed={chapter === null} onClick={() => pick(null)}>
            All <em>{candidates.length}</em>
          </button>
          {chapters.map((c) => (
            <button key={c} type="button" aria-pressed={chapter === c} onClick={() => pick(c)}>
              {c || 'Loose photos'} <em>{candidates.filter((x) => x.chapter === c).length}</em>
            </button>
          ))}
        </div>
      )}
      <div className="thumbs">
        {list.slice(0, shown).map((c) => (
          <button key={c.id} type="button" className="thumb" aria-pressed={cover === c.id} aria-label={`Use ${c.name} as cover`} title={c.name} onClick={() => onPick(c.id)}>
            <img src={thumb(c.id)} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      <div className="covmore">
        <span className="small">
          Showing {Math.min(shown, list.length)} of {list.length}
        </span>
        {shown < list.length && (
          <button type="button" className="pill" onClick={() => setShown((n) => n + PAGE * 2)}>
            Show more
          </button>
        )}
      </div>
    </>
  );
}
