'use client';

import Link from 'next/link';
import { useEffect, useId, useState, useTransition, type ReactElement, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { backToFile, driveNow, saveAddress, saveDrive, saveGoogle, savePassword } from '@/app/studio/settings-actions';
import { PASSWORD_MIN } from '@/lib/settings-format';
import { Confirm, Fields, State, Text, Wrong } from './form';
import { Fold } from './motion';
import { SymAccountCircle, SymDns, SymFolder, SymKey, SymKeyboardArrowDown, SymLanguage, SymMail, SymOpenInNew, SymPassword, type SymProps } from '@/components/m3/icons';
import { THROUGH } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';

type Group = 'address' | 'google' | 'drive';

export interface SettingsNow {
  method: 'google' | 'password' | 'dev';
  lost: boolean;
  url: string;
  local: boolean;
  emails: string;
  clientId: string;
  google: boolean;
  password: boolean;
  folder: string;
  account: string;
  mail: string;
  /** Saved in the Studio, over the file of the server. */
  here: Record<Group, boolean>;
  /** The file of the server has it too. */
  file: Record<Group, boolean>;
}

type Reply = { ok: true } | { ok: false; error: string };

/** Sends one card, says how it went and brings the page up to date. */
function useSend(toast: (s: string) => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const send = (call: () => Promise<Reply>, said: string, then?: () => void) =>
    start(async () => {
      setError('');
      const r = await call().catch((): Reply => ({ ok: false, error: 'The Studio did not answer. Reload the page and try again.' }));
      if (!r.ok) return setError(r.error);
      then?.();
      toast(said);
      router.refresh();
    });
  return { pending, error, setError, send };
}

type Is = Parameters<typeof State>[0]['is'];

/**
 * One thing the site runs on. On a wide screen a card, side by side with the
 * others; on a narrow one only its name and how it is, and pressing it opens
 * the rest in its place, so the page is never one long column.
 */
function Sec({ title, icon: Icon, is, state, children }: { title: string; icon: (p: SymProps) => ReactElement; is?: Is; state: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className={`m-card s-card of-sec${open ? ' open' : ''}`}>
      <header>
        <h2 className="t-title-l em">{title}</h2>
        {is && <State is={is}>{state}</State>}
      </header>
      <h2 className="fold">
        <button type="button" className="m-state" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <Icon fill={open} />
          <span className="grow">
            <b className="t-title-m em">{title}</b>
            <small className="t-body-m">{state}</small>
          </span>
          {/* what needs him is seen without opening it */}
          {(is === 'warn' || is === 'bad') && <i className={is} />}
          <SymKeyboardArrowDown />
        </button>
      </h2>
      <div className="in" id={id}>
        {children}
      </div>
    </section>
  );
}

/** The password of the Studio, asked before what could leave him outside. */
const Prove = ({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) => (
  <Text id={id} size="full" label="Your Studio password" type="password" autoComplete="current-password" maxLength={200} hint="To be sure you can still get in if this goes wrong." value={value} onChange={onChange} />
);

/** Back to what the file of the server says. */
function Back({ what, now, toast }: { what: Group; now: SettingsNow; toast: (s: string) => void }) {
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const { pending, error, setError, send } = useSend(toast);
  if (!now.here[what] || !now.file[what]) return null;
  const close = () => (setAsking(false), setPassword(''), setError(''));
  return (
    <>
      <Fold open={asking}>
        <Confirm yes={pending ? 'Checking…' : 'Go back'} pending={pending} error={error} ready={what === 'drive' || !!password} onYes={() => send(() => backToFile(what, password), 'Back to the server’s own', close)} onNo={close}>
          <p>What you saved here is forgotten, and the site uses what the file of the server says, if it still works.</p>
          {what !== 'drive' && (
            <Fields>
              <Prove id={`back-${what}`} value={password} onChange={setPassword} />
            </Fields>
          )}
        </Confirm>
      </Fold>
      {!asking && (
        <div className="s-acts">
          <button type="button" className="m-btn text m-state" onClick={() => setAsking(true)}>
            Go back to the server’s own
          </button>
        </div>
      )}
    </>
  );
}

export function SettingsEditor({ now }: { now: SettingsNow }) {
  const toast = useSnack();
  const p = { now, toast };
  return (
    <>
      <Wrong>{now.lost && 'Something saved here can’t be read any more, because APP_SECRET changed on the server. The site uses the server’s own values until you save it again.'}</Wrong>
      <div className="of-set">
        <div className="s-stack">
          <Address key={now.url} {...p} />
          <Google key={`${now.emails} ${now.clientId}`} {...p} />
        </div>
        <Sec title="Email" icon={SymMail} is={now.mail ? 'on' : 'warn'} state={now.mail ? 'Connected' : 'Not connected'}>
          <p className="of-say">{now.mail ? <>Emails leave from <b>{now.mail}</b>.</> : 'No mailbox is connected yet.'}</p>
          <div className="s-acts">
            <Link className="m-btn tonal m-state" href="/studio/email" transitionTypes={THROUGH}>
              Open Email
            </Link>
          </div>
        </Sec>
        <Password {...p} />
        <Drive key={`${now.folder} ${now.account}`} {...p} />
        <Sec title="Only on the server" icon={SymDns} state="Can’t be changed from here">
          <dl className="of-fixed">
            <div>
              <dt>The secret key of the site (APP_SECRET)</dt>
              <dd>It locks every code, link and session, and what is saved on this page. With another one, no client could open their gallery.</dd>
            </div>
            <div>
              <dt>The database and its password</dt>
              <dd>This page is kept in the database, so the site has to open it before it can read anything here.</dd>
            </div>
            <div>
              <dt>The folder where photos are stored</dt>
              <dd>It is part of how the server was set up. Pointing to another one would leave the site without its photos.</dd>
            </div>
          </dl>
        </Sec>
      </div>
    </>
  );
}

type Part = { now: SettingsNow; toast: (s: string) => void };

function Address({ now, toast }: Part) {
  const [url, setUrl] = useState(now.url);
  const [password, setPassword] = useState('');
  const { pending, error, send } = useSend(toast);
  const changed = url.trim() !== now.url;
  return (
    <Sec title="Site address" icon={SymLanguage} is={now.local ? 'warn' : 'on'} state={now.local ? 'Only this computer' : 'Public'}>
      <form
        className="of-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(() => saveAddress(url, password), 'Address saved', () => setPassword(''));
        }}
      >
        <Fields>
          <Text id="surl" size="full" label="Address" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} hint="It goes in the links of galleries, quotes and emails." eg="https://name.com" value={url} onChange={setUrl} />
          <Fold className="of-prove" open={changed}>
            <Prove id="surlp" value={password} onChange={setPassword} />
          </Fold>
        </Fields>
        {changed && (
          <p className="t-body-m muted">
            The new domain has to lead to this site already. Links you sent before keep working only while the old one does.
            {now.google && ' For Google sign-in, add its return address to the client in Google first.'}
          </p>
        )}
        <Wrong>{error}</Wrong>
        <div className="s-acts">
          <button type="submit" className="m-btn m-state" disabled={pending || !changed || !password}>
            {pending ? 'Checking the address…' : 'Save address'}
          </button>
        </div>
      </form>
      <Back what="address" now={now} toast={toast} />
    </Sec>
  );
}

function Drive({ now, toast }: Part) {
  const [folder, setFolder] = useState(now.folder);
  const [key, setKey] = useState<{ name: string; text: string } | null>(null);
  const [state, setState] = useState<{ name: string } | { error: string } | null>(null);
  const { pending, error, setError, send } = useSend(toast);
  const changed = folder.trim() !== now.folder || !!key;

  useEffect(() => {
    let live = true;
    driveNow().then(
      (r) => live && setState(r.ok ? { name: r.name } : { error: r.error }),
      () => live && setState({ error: 'Drive could not be checked. Reload the page.' }),
    );
    return () => {
      live = false;
    };
  }, []);

  const take = async (f?: File) => {
    if (!f) return;
    setError('');
    if (f.size > 20_000) return setError('That file is too large to be a key.');
    setKey({ name: f.name, text: await f.text() });
  };

  return (
    <Sec title="Google Drive" icon={SymFolder} is={!state ? 'off' : 'name' in state ? 'on' : 'bad'} state={!state ? 'Checking…' : 'name' in state ? 'Connected' : 'Not working'}>
      {state && ('name' in state ? <p className="of-say">Your photos come from <b>{state.name}</b>.</p> : <Wrong>{state.error}</Wrong>)}
      <form
        className="of-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(() => saveDrive(folder, key?.text ?? ''), 'Drive saved', () => setKey(null));
        }}
      >
        <Fields>
          <Text id="sfolder" size="full" label="Photo library folder" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={300} hint="Paste its link from Drive. The Studio sees this folder and what is inside." eg="https://drive.google.com/drive/folders/…" value={folder} onChange={setFolder} />
        </Fields>
        {now.account && (
          <p className="t-body-m muted">
            The folder has to be shared, as Viewer, with <code>{now.account}</code>
          </p>
        )}
        <div className="s-acts">
          <label className="m-btn tonal m-state of-file">
            <SymKey />
            {key ? key.name : now.account ? 'Change the key' : 'Choose the key'}
            <input
              type="file"
              accept=".json,application/json"
              className="vh"
              onChange={(e) => {
                void take(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {key && (
            <button type="button" className="m-btn text m-state" onClick={() => setKey(null)}>
              Keep the current one
            </button>
          )}
        </div>
        {key && <p className="t-body-m muted">The .json file of a Google service account. It is kept encrypted and never shown. Before saving, the Studio checks that it opens the folder of every gallery.</p>}
        <Wrong>{error}</Wrong>
        <div className="s-acts">
          <button type="submit" className="m-btn m-state" disabled={pending || !changed || !folder.trim()}>
            {pending ? 'Checking with Drive…' : 'Save Drive'}
          </button>
        </div>
      </form>
      <Back what="drive" now={now} toast={toast} />
    </Sec>
  );
}

function Password({ now, toast }: Part) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const { pending, error, send } = useSend(toast);
  const asks = now.password && now.method !== 'google';
  const short = next.length > 0 && next.length < PASSWORD_MIN;
  const differs = again.length > 0 && again !== next;
  return (
    <Sec title="Studio password" icon={SymPassword} is={now.password ? 'on' : 'warn'} state={now.password ? 'On' : 'None yet'}>
      <form
        className="of-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(() => savePassword(current, next), 'Password saved', () => (setCurrent(''), setNext(''), setAgain('')));
        }}
      >
        <Fields>
          {asks && <Text id="spw0" size="full" label="Current password" type="password" autoComplete="current-password" maxLength={200} value={current} onChange={setCurrent} />}
          <Text id="spw1" size="l" label="New password" type="password" autoComplete="new-password" maxLength={200} hint={`At least ${PASSWORD_MIN} characters.`} bad={short ? `At least ${PASSWORD_MIN} characters.` : undefined} value={next} onChange={setNext} />
          <Text id="spw2" size="l" label="Again" type="password" autoComplete="new-password" maxLength={200} hint="To be sure of what you typed." bad={differs ? 'They are not the same.' : undefined} value={again} onChange={setAgain} />
        </Fields>
        <p className="t-body-m muted">Keep it somewhere safe: it is your way in if Google fails. Other devices that came in with the old one are signed out.</p>
        <Wrong>{error}</Wrong>
        <div className="s-acts">
          <button type="submit" className="m-btn m-state" disabled={pending || next.length < PASSWORD_MIN || next !== again || (asks && !current)}>
            {pending ? 'Saving…' : 'Save password'}
          </button>
        </div>
      </form>
    </Sec>
  );
}

function Google({ now, toast }: Part) {
  const [emails, setEmails] = useState(now.emails);
  const [clientId, setClientId] = useState(now.clientId);
  const [secret, setSecret] = useState('');
  const [password, setPassword] = useState('');
  const { pending, error, send } = useSend(toast);
  const changed = emails.trim() !== now.emails || clientId.trim() !== now.clientId || !!secret;
  return (
    <Sec title="Google sign-in" icon={SymAccountCircle} is={now.google ? 'on' : 'off'} state={now.google ? 'On' : 'Off'}>
      <form
        className="of-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(() => saveGoogle({ emails, clientId, secret }, password), 'Google sign-in saved', () => (setSecret(''), setPassword('')));
        }}
      >
        <Fields>
          <Text id="sadm" size="full" label="Accounts that can enter the Studio" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={600} hint="Separate them with commas." eg="name@gmail.com" value={emails} onChange={setEmails} />
          <Text id="scid" size="full" label="Client ID" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} eg="123-abc.apps.googleusercontent.com" value={clientId} onChange={setClientId} />
          <Text id="ssec" size="full" label="Client secret" type="password" autoComplete="off" spellCheck={false} maxLength={200} hint={now.google ? 'There is one saved. Write here only to change it.' : 'Kept encrypted, never shown again.'} value={secret} onChange={setSecret} />
          <Fold className="of-prove" open={changed}>
            <Prove id="sgp" value={password} onChange={setPassword} />
          </Fold>
        </Fields>
        <p className="t-body-m muted">
          In Google, the client needs this return address: <code>{now.url}/api/auth/google/callback</code>
        </p>
        <Wrong>{error}</Wrong>
        <div className="s-acts">
          <button type="submit" className="m-btn m-state" disabled={pending || !changed || !password}>
            {pending ? 'Checking with Google…' : 'Save Google sign-in'}
          </button>
          <a className="m-btn text m-state" href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">
            <SymOpenInNew />
            Open Google Cloud
          </a>
        </div>
      </form>
      <Back what="google" now={now} toast={toast} />
    </Sec>
  );
}
