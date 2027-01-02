'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { previewMail, sendToClient, testMail } from '@/app/studio/mail-actions';
import { SymComputer, SymSend, SymSmartphone } from '@/components/m3/icons';
import { Load } from '@/components/m3/Load';
import { Area, Dialog, Field, Fields, Seg, Text, Wrong } from './form';
import { tried } from './tried';
import { isEmail } from '@/lib/email/frame';
import type { KnownClient, MailRef } from '@/lib/mail-types';

export type Preview = Extract<Awaited<ReturnType<typeof previewMail>>, { ok: true }>;

const SCREENS = [
  { id: 'computer', name: 'Computer', icon: <SymComputer /> },
  { id: 'phone', name: 'Phone', icon: <SymSmartphone /> },
] as const;

/** The message as it arrives, on a computer or on a phone; both at once where there is room (.of-view in office.css). */
export function MailPreview({ page, subject, busy }: { page: string; subject: string; busy: boolean }) {
  const [on, setOn] = useState<'computer' | 'phone'>('computer');
  return (
    <div className="of-view">
      <div className="bar">
        <span className="t-body-m muted" aria-live="polite">
          {busy ? 'Drawing the email…' : 'As it arrives'}
        </span>
        <Seg label="Screen" value={on} onChange={setOn} options={SCREENS} />
      </div>
      <div className="screens" data-on={on}>
        {SCREENS.map((s) => (
          <div key={s.id} className={s.id}>
            {page ? <iframe title={`${subject}. ${s.name}`} srcDoc={page} sandbox="" /> : busy && <Load />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** It may have gone out all the same. */
const LOST = 'No answer came back. Look in your Sent folder before sending it again.';

type Target = { kind: 'delivery'; id: string; note: string } | { kind: 'reminder'; id: string } | { kind: 'quote'; id: string };

/**
 * Send an email without leaving the page: who it goes to, a note, and the real
 * message beside them. Seeing it is the confirmation, so Send sends.
 */
export function MailComposer({ target, to: initialTo, clients = [], onClose, onSent }: { target: Target; to: string; clients?: KnownClient[]; onClose: () => void; onSent: (to: string) => void }) {
  const form = useId();
  const [to, setTo] = useState(initialTo);
  const [note, setNote] = useState(target.kind === 'delivery' ? target.note : '');
  const [mail, setMail] = useState<Preview | null>(null);
  const [drawing, setDrawing] = useState(true);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');
  const [doing, setDoing] = useState<'send' | 'test' | null>(null);
  const [pending, start] = useTransition();
  const ref: Target = target.kind === 'delivery' ? { ...target, note } : target;

  // the preview follows the note a moment after typing stops
  const first = useRef(true);
  useEffect(() => {
    let live = true;
    setDrawing(true);
    const t = setTimeout(
      async () => {
        const r = await tried(previewMail(ref), 'The email could not be drawn. Check the connection, close this and open it again.');
        if (!live) return;
        setDrawing(false);
        if (r.ok) setMail(r);
        else setError(r.error);
      },
      first.current ? 0 : 500,
    );
    first.current = false;
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, target.id]);

  const act = (what: 'send' | 'test') =>
    start(async () => {
      setError('');
      setSaid('');
      setDoing(what);
      const r = what === 'send' ? await tried(sendToClient(ref, to), LOST) : await tried(testMail(ref), LOST);
      setDoing(null);
      if (!r.ok) return setError(r.error);
      if (what === 'send') onSent(r.to);
      else setSaid(`Test sent to ${r.to}.`);
    });

  const ready = !!mail?.from && !mail.blocked && isEmail(to.trim());
  const known = clients.filter((c) => isEmail(c.email));

  return (
    <Dialog
      title={{ quote: 'Send the quote', delivery: 'Send the gallery', reminder: 'Send the reminder' }[target.kind]}
      size="mail"
      dirty={to !== initialTo || (target.kind === 'delivery' && note !== target.note)}
      busy={pending}
      onClose={onClose}
      foot={
        <>
          <Wrong>{mail?.blocked}</Wrong>
          <Wrong>{error}</Wrong>
          <span className="t-body-m muted" role="status">
            {said}
          </span>
          <div className="s-acts">
            <button type="button" className="m-btn text m-state" disabled={!mail?.from || pending || drawing} onClick={() => act('test')}>
              {doing === 'test' ? 'Sending…' : 'Send me a test'}
            </button>
            <button type="submit" form={form} className="m-btn m-state" disabled={!ready || pending || drawing}>
              <SymSend />
              {doing === 'send' ? 'Sending…' : 'Send'}
            </button>
          </div>
        </>
      }
    >
      <form
        id={form}
        className="of-write"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !pending && !drawing) act('send');
        }}
      >
        <Fields>
          <Text size="full" id="mto" label="Client’s email" type="email" autoComplete="off" maxLength={160} list={known.length ? 'mknown' : undefined} value={to} onChange={setTo} eg="ana@gmail.com" autoFocus={!initialTo} />
          {target.kind === 'delivery' && <Area label="A note from you" tag="optional" eg="Gracias por dejarme acompañarles ese día." maxLength={1200} value={note} onChange={setNote} />}
        </Fields>
        {known.length > 0 && (
          <datalist id="mknown">
            {[...new Map(known.map((c) => [c.email, c])).values()].map((c) => (
              <option key={c.email} value={c.email}>
                {c.name}
              </option>
            ))}
          </datalist>
        )}
        {mail && !mail.from && (
          <Wrong>
            Your mailbox isn’t connected yet. <Link href="/studio/email">Connect it</Link>, it takes two minutes.
          </Wrong>
        )}
        {mail && (
          <Fields>
            <Field group label="Subject" size="full">
              <b>{mail.subject}</b>
            </Field>
            {mail.from && (
              <Field group label="From" size="full">
                <span>{mail.from}</span>
              </Field>
            )}
            {mail.files.map((f) => (
              <Field key={f.name} group label="Attached" tag={`${f.kb} KB`} size="full">
                {target.kind === 'quote' ? (
                  <a href={`/api/studio/quotes/${target.id}/pdf`} target="_blank" rel="noopener">
                    {f.name}
                  </a>
                ) : (
                  <span>{f.name}</span>
                )}
              </Field>
            ))}
          </Fields>
        )}
      </form>
      <MailPreview page={mail?.page ?? ''} subject={mail?.subject ?? 'Email'} busy={drawing} />
    </Dialog>
  );
}
