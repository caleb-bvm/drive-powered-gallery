'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { connectMail, disconnectMail, previewMail, testMail } from '@/app/studio/mail-actions';
import type { SampleKind } from '@/lib/mail-types';
import type { Lang } from '@/lib/pricing';
import { MailPreview, type Preview } from './MailComposer';
import { Card, Confirm, Fields, LANGS, Num, Seg, Text, Wrong } from './form';
import { useToast } from './Toast';

type Status = { address: string; source: 'studio' | 'settings' | null; server: { host: string; port: number } | null; lost: boolean };

export function MailboxEditor({ status, suggested, sendsLinks }: { status: Status; suggested: string; sendsLinks: boolean }) {
  const router = useRouter();
  const [toast, Toast] = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(!status.source);
  const [address, setAddress] = useState(status.address || suggested);
  const [password, setPassword] = useState('');
  const [other, setOther] = useState(!!status.server);
  const [host, setHost] = useState(status.server?.host ?? '');
  const [port, setPort] = useState<number | null>(status.server?.port ?? 465);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);

  const connect = () =>
    start(async () => {
      setError('');
      const r = await connectMail(address, password, other ? { host, port } : null);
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
      <div className="cards">
        <Card title="Your mailbox" aside={<span className={`lamp${status.source ? ' on' : ' half'}`}>{status.source ? 'Connected' : 'Not connected'}</span>}>
          {status.source && (
            <p>
              Emails leave from <b>{status.address}</b>, stay in your Sent folder, and clients reply to you there.
              {status.source === 'settings' && ' It comes from the file of the server; what you connect here takes its place.'}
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
              <Seg
                label="Mail provider"
                value={other ? 'other' : 'gmail'}
                onChange={(k) => (setOther(k === 'other'), setError(''))}
                options={[
                  { id: 'gmail', name: 'Gmail' },
                  { id: 'other', name: 'Another provider' },
                ]}
              />
              <Fields>
              {other && (
                <>
                  <Text id="mbhost" label="Outgoing server (SMTP)" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={120} value={host} onChange={setHost} eg="smtp.name.com" />
                  <Num id="mbport" label="Port" min={1} max={65535} value={port} onChange={setPort} />
                </>
              )}
              <Text size="full" id="mbaddr" label={other ? 'Email address' : 'Gmail address'} type="email" autoComplete="off" maxLength={160} value={address} onChange={setAddress} eg="name@gmail.com" />
              <Text
                id="mbpass"
                size="full"
                label={other ? 'Password' : 'App password'}
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                maxLength={other ? 200 : 80}
                hint={other ? 'Kept encrypted, never shown again.' : 'The 16 letters Google gives you. Kept encrypted, never shown again.'}
                value={password}
                onChange={setPassword}
              />
              </Fields>
              <Wrong>{error}</Wrong>
              <div className="acts">
                <button type="submit" className="pill solid" disabled={pending || !address.trim() || !password || (other && !host.trim())}>
                  {pending ? 'Checking…' : 'Connect'}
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
                <Confirm yes="Disconnect it" pending={pending} error={error} onYes={disconnect} onNo={() => setLeaving(false)}>
                  <p>The Studio forgets the password and stops sending emails.</p>
                </Confirm>
              )}
              {!leaving && <Wrong>{error}</Wrong>}
            </>
          )}
        </Card>

        {open && !other && (
          <Card title="Get the app password">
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
          </Card>
        )}
        {!sendsLinks && (
          <Card title="Before writing to clients">
            <p>This site still has no public address (Settings, Site address). Until it does, galleries can’t be emailed to clients and quotes go without their link. Tests to yourself work.</p>
          </Card>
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
    <Card
      title="What clients receive"
      hint={`Drawn with your latest ${what === 'quote' ? 'quote' : 'gallery'}, or an example if there is none.`}
      aside={
        <button type="button" className="pill" disabled={!connected || pending || busy} onClick={test}>
          {pending ? 'Sending…' : 'Send me a test'}
        </button>
      }
    >
      <div className="acts">
        <Seg
          label="Email"
          value={what}
          onChange={setWhat}
          options={[
            { id: 'delivery', name: 'Gallery' },
            { id: 'reminder', name: 'Reminder' },
            { id: 'quote', name: 'Quote' },
          ]}
        />
        <Seg label="Language" options={LANGS} value={lang} onChange={setLang} />
      </div>
      <Wrong>{error}</Wrong>
      <MailPreview page={mail?.page ?? ''} subject={mail?.subject ?? 'Email'} busy={busy} />
    </Card>
  );
}
