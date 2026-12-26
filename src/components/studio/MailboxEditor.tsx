'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { connectMail, disconnectMail, previewMail, testMail } from '@/app/studio/mail-actions';
import type { SampleKind } from '@/lib/mail-types';
import type { Lang } from '@/lib/pricing';
import { MailPreview, type Preview } from './MailComposer';
import { useToast } from './Toast';

type Status = { address: string; source: 'studio' | 'settings' | null; lost: boolean };

export function MailboxEditor({ status, suggested, sendsLinks }: { status: Status; suggested: string; sendsLinks: boolean }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(!status.source);
  const [address, setAddress] = useState(status.address || suggested);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);

  const connect = () =>
    start(async () => {
      setError('');
      const r = await connectMail(address, password);
      if (!r.ok) return setError(r.error);
      setPassword('');
      setOpen(false);
      toast(`Connected as ${r.address}`);
      router.refresh();
    });
  const disconnect = () =>
    start(async () => {
      setError('');
      const r = await disconnectMail();
      if (!r.ok) return setError(r.error);
      setLeaving(false);
      setOpen(true);
      toast('Mailbox disconnected');
      router.refresh();
    });

  return (
    <div className="mailpage">
      <div className="stack">
        <section className="panel">
          <div className="row">
            <h2>Your mailbox</h2>
            <span className={`lamp${status.source ? ' on' : ' half'}`}>{status.source ? 'Connected' : 'Not connected'}</span>
          </div>
          {status.source && (
            <p>
              Emails leave from <b>{status.address}</b>, stay in your Sent folder, and clients reply to you there.
              {status.source === 'settings' && ' It comes from deploy/.env; what you connect here takes its place.'}
            </p>
          )}
          {status.lost && <p className="err">The password saved here can’t be read any more, because APP_SECRET changed. Write it again.</p>}
          {open ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                connect();
              }}
            >
              <div className="f">
                <label htmlFor="mbaddr">Gmail address</label>
                <input id="mbaddr" type="email" autoComplete="off" maxLength={160} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="name@gmail.com" />
              </div>
              <div className="f">
                <label htmlFor="mbpass">App password</label>
                <input id="mbpass" type="password" autoComplete="new-password" spellCheck={false} maxLength={80} value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="mbhint" />
                <span className="fhint" id="mbhint">
                  16 letters that Google gives you, with or without the spaces. It is kept encrypted and never shown again.
                </span>
              </div>
              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}
              <div className="acts">
                <button type="submit" className="pill solid" disabled={pending || !address.trim() || !password}>
                  {pending ? 'Checking with Google…' : 'Connect'}
                </button>
                {status.source && (
                  <button type="button" className="pill quiet" disabled={pending} onClick={() => (setOpen(false), setPassword(''), setError(''))}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <>
              <div className="acts">
                <button type="button" className="pill" onClick={() => setOpen(true)}>
                  Change address or password
                </button>
                {status.source === 'studio' && (
                  <button type="button" className="pill quiet" disabled={pending || leaving} onClick={() => setLeaving(true)}>
                    Disconnect
                  </button>
                )}
              </div>
              {leaving && (
                <div className="confirm">
                  <p>The Studio forgets the password and stops sending emails.</p>
                  <div className="acts">
                    <button type="button" className="pill solid" disabled={pending} onClick={disconnect}>
                      Disconnect it
                    </button>
                    <button type="button" className="pill quiet" disabled={pending} onClick={() => setLeaving(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {error && <p className="err">{error}</p>}
            </>
          )}
        </section>

        {open && (
          <section className="panel">
            <h2>Get the app password</h2>
            <ol className="how">
              <li>
                Turn on{' '}
                <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noopener noreferrer">
                  2-Step Verification
                </a>{' '}
                in your Google account, if it isn’t on yet.
              </li>
              <li>
                Open{' '}
                <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">
                  App passwords
                </a>
                , write a name such as Caleb’s Gallery and create it.
              </li>
              <li>Copy the 16 letters and paste them here. Google shows them only once.</li>
            </ol>
            <p className="small">Changing the password of your Google account cancels it. Then create another one and save it here.</p>
          </section>
        )}
        {!sendsLinks && (
          <section className="panel">
            <h2>Before writing to clients</h2>
            <p>This site still has no public address (SITE_URL in deploy/.env). Until it does, galleries can’t be emailed to clients and quotes go without their link. Tests to yourself work.</p>
          </section>
        )}
      </div>
      <Templates connected={!!status.source} toast={toast} />
      {Toast}
    </div>
  );
}

function Templates({ connected, toast }: { connected: boolean; toast: (s: string) => void }) {
  const [what, setWhat] = useState<SampleKind>('delivery');
  const [lang, setLang] = useState<Lang>('es');
  const [mail, setMail] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    setBusy(true);
    setError('');
    previewMail({ kind: 'sample', what, lang }).then((r) => {
      if (!live) return;
      setBusy(false);
      if (r.ok) setMail(r);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [what, lang]);

  const test = () =>
    start(async () => {
      setError('');
      const r = await testMail({ kind: 'sample', what, lang });
      if (!r.ok) return setError(r.error);
      toast(`Test sent to ${r.to}`);
    });

  return (
    <section className="panel">
      <div className="row">
        <h2>What clients receive</h2>
        <button type="button" className="pill" disabled={!connected || pending || busy} onClick={test}>
          {pending ? 'Sending…' : 'Send me a test'}
        </button>
      </div>
      <div className="acts">
        <div className="seg">
          <button type="button" aria-pressed={what === 'delivery'} onClick={() => setWhat('delivery')}>
            Gallery
          </button>
          <button type="button" aria-pressed={what === 'reminder'} onClick={() => setWhat('reminder')}>
            Reminder
          </button>
          <button type="button" aria-pressed={what === 'quote'} onClick={() => setWhat('quote')}>
            Quote
          </button>
        </div>
        <div className="seg">
          <button type="button" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>
            Español
          </button>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            English
          </button>
        </div>
      </div>
      <p className="small">Drawn with your latest {what === 'quote' ? 'quote' : 'gallery'}, or an example if there is none.</p>
      {error && <p className="err">{error}</p>}
      <MailPreview page={mail?.page ?? ''} subject={mail?.subject ?? 'Email'} busy={busy} />
    </section>
  );
}
