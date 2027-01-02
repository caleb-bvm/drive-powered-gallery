'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { connectMail, disconnectMail, previewMail, testMail } from '@/app/studio/mail-actions';
import type { SampleKind } from '@/lib/mail-types';
import type { Lang } from '@/lib/pricing';
import { MailPreview, type Preview } from './MailComposer';
import { Card, Confirm, Fields, LANGS, Num, Seg, State, Text, Wrong } from './form';
import { Fold } from './motion';
import { tried } from './tried';
import { SymSend } from '@/components/m3/icons';
import { THROUGH } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';

type Status = { address: string; source: 'studio' | 'settings' | null; server: { host: string; port: number } | null; lost: boolean };

export function MailboxEditor({ status, suggested, sendsLinks }: { status: Status; suggested: string; sendsLinks: boolean }) {
  const router = useRouter();
  const toast = useSnack();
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
      const r = await tried(connectMail(address, password, other ? { host, port } : null));
      if (!r.ok) return setError(r.error);
      setPassword('');
      setOpen(false);
      toast(`Connected as ${r.address}`);
      router.refresh();
    });
  const disconnect = () =>
    start(async () => {
      setError('');
      const r = await tried(disconnectMail());
      if (!r.ok) return setError(r.error);
      setLeaving(false);
      setOpen(true);
      toast('Mailbox disconnected');
      router.refresh();
    });

  return (
    <div className="of-two">
      <div className="s-stack">
        <Card title="Your mailbox" aside={<State is={status.source ? 'on' : 'warn'}>{status.source ? 'Connected' : 'Not connected'}</State>}>
          {status.source && (
            <p className="of-say">
              Emails leave from <b>{status.address}</b>, stay in your Sent folder, and clients reply to you there.
              {status.source === 'settings' && ' It comes from the file of the server; what you connect here takes its place.'}
            </p>
          )}
          <Wrong>{status.lost && 'The password saved here can’t be read any more, because APP_SECRET changed. Write it again.'}</Wrong>
          {open ? (
            <form
              className="of-form"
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
                    <Text id="mbhost" label="Outgoing server" tag="SMTP" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={120} value={host} onChange={setHost} eg="smtp.name.com" />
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
              <div className="s-acts">
                <button type="submit" className="m-btn m-state" disabled={pending || !address.trim() || !password || (other && !host.trim())}>
                  {pending ? 'Checking…' : 'Connect'}
                </button>
                {status.source && (
                  <button type="button" className="m-btn text m-state" disabled={pending} onClick={() => (setOpen(false), setPassword(''), setError(''))}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <>
              <div className="s-acts">
                <button type="button" className="m-btn tonal m-state" onClick={() => setOpen(true)}>
                  Change address or password
                </button>
                {status.source === 'studio' && (
                  <button type="button" className="m-btn text m-state" disabled={pending || leaving} onClick={() => setLeaving(true)}>
                    Disconnect
                  </button>
                )}
              </div>
              <Fold open={leaving}>
                <Confirm yes="Disconnect it" pending={pending} error={error} onYes={disconnect} onNo={() => setLeaving(false)}>
                  <p>The Studio forgets the password and stops sending emails.</p>
                </Confirm>
              </Fold>
              {!leaving && <Wrong>{error}</Wrong>}
            </>
          )}
        </Card>

        {open && !other && (
          <Card title="Get the app password">
            <ol className="of-how">
              <li>
                <span>
                  Turn on{' '}
                  <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noopener noreferrer">
                    2-Step Verification
                  </a>{' '}
                  in your Google account, if it isn’t on yet.
                </span>
              </li>
              <li>
                <span>
                  Open{' '}
                  <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">
                    App passwords
                  </a>
                  , write a name such as Caleb’s Gallery and create it.
                </span>
              </li>
              <li>
                <span>Copy the 16 letters and paste them here. Google shows them only once.</span>
              </li>
            </ol>
            <p className="t-body-m muted">Changing the password of your Google account cancels it. Then create another one and save it here.</p>
          </Card>
        )}
        {!sendsLinks && (
          <Card title="Before writing to clients" tone="tertiary">
            <p className="of-say">
              This site still has no public address (
              <Link href="/studio/settings" transitionTypes={THROUGH}>
                Settings, Site address
              </Link>
              ). Until it does, galleries can’t be emailed to clients and quotes go without their link. Tests to yourself work.
            </p>
          </Card>
        )}
      </div>
      <Templates connected={!!status.source} toast={toast} />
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
      const r = await tried(testMail({ kind: 'sample', what, lang }), 'No answer came back. Look in your mailbox before sending it again.');
      if (!r.ok) return setError(r.error);
      toast(`Test sent to ${r.to}`);
    });

  return (
    <Card
      title="What clients receive"
      hint={`Drawn with your latest ${what === 'quote' ? 'quote' : 'gallery'}, or an example if there is none.`}
      aside={
        <button type="button" className="m-btn tonal m-state" disabled={!connected || pending || busy} onClick={test}>
          <SymSend />
          {pending ? 'Sending…' : 'Send me a test'}
        </button>
      }
    >
      <div className="of-which">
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
