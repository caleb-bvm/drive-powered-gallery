'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { previewMail, sendToClient, testMail } from '@/app/studio/mail-actions';
import { isEmail } from '@/lib/email/frame';
import type { KnownClient, MailRef } from '@/lib/mail-types';

export type Preview = Extract<Awaited<ReturnType<typeof previewMail>>, { ok: true }>;

/** The message as it arrives, on a computer or on a phone. */
export function MailPreview({ page, subject, busy }: { page: string; subject: string; busy: boolean }) {
  const [phone, setPhone] = useState(false);
  return (
    <div className="mailview">
      <div className="row">
        <span className="small">{busy ? 'Drawing the email…' : 'As it arrives'}</span>
        <div className="seg">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
            Computer
          </button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
            Phone
          </button>
        </div>
      </div>
      <div className={`mailframe${phone ? ' phone' : ''}`}>{page ? <iframe title={subject} srcDoc={page} sandbox="" /> : <p className="loading">Drawing the email…</p>}</div>
    </div>
  );
}

type Target = { kind: 'delivery'; id: string; note: string } | { kind: 'reminder'; id: string } | { kind: 'quote'; id: string };

/**
 * Send an email without leaving the page: who it goes to, a note, and the real
 * message beside them. Seeing it is the confirmation, so Send sends.
 */
export function MailComposer({ target, to: initialTo, clients = [], onClose, onSent }: { target: Target; to: string; clients?: KnownClient[]; onClose: () => void; onSent: (to: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState(initialTo);
  const [note, setNote] = useState(target.kind === 'delivery' ? target.note : '');
  const [mail, setMail] = useState<Preview | null>(null);
  const [drawing, setDrawing] = useState(true);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');
  const [doing, setDoing] = useState<'send' | 'test' | null>(null);
  const [pending, start] = useTransition();
  const ref: Target = target.kind === 'delivery' ? { ...target, note } : target;

  useEffect(() => {
    box.current?.showModal();
  }, []);

  // the preview follows the note a moment after typing stops
  const first = useRef(true);
  useEffect(() => {
    let live = true;
    setDrawing(true);
    const t = setTimeout(
      async () => {
        const r = await previewMail(ref);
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
      const r = what === 'send' ? await sendToClient(ref, to) : await testMail(ref);
      setDoing(null);
      if (!r.ok) return setError(r.error);
      if (what === 'send') onSent(r.to);
      else setSaid(`Test sent to ${r.to}.`);
    });

  const ready = !!mail?.from && !mail.blocked && isEmail(to.trim());
  const known = clients.filter((c) => isEmail(c.email));

  return (
    <dialog ref={box} className="mailer" aria-label="Send by email" onCancel={(e) => (pending ? e.preventDefault() : undefined)} onClose={onClose}>
      <form
        className="mailform"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !pending) act('send');
        }}
      >
        <h2>{{ quote: 'Send the quote', delivery: 'Send the gallery', reminder: 'Send the reminder' }[target.kind]}</h2>
        <div className="f">
          <label htmlFor="mto">Client’s email</label>
          <input id="mto" type="email" autoComplete="off" maxLength={160} list={known.length ? 'mknown' : undefined} value={to} onChange={(e) => setTo(e.target.value)} placeholder="ana@gmail.com" autoFocus={!initialTo} />
          {known.length > 0 && (
            <datalist id="mknown">
              {known.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name}
                </option>
              ))}
            </datalist>
          )}
        </div>
        {target.kind === 'delivery' && (
          <div className="f">
            <label htmlFor="mnote">A note from you, optional</label>
            <textarea id="mnote" rows={4} maxLength={1200} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        {mail && (
          <dl className="mailhead">
            <div>
              <dt>Subject</dt>
              <dd>{mail.subject}</dd>
            </div>
            {mail.from && (
              <div>
                <dt>From</dt>
                <dd>{mail.from}</dd>
              </div>
            )}
            {mail.files.map((f) => (
              <div key={f.name}>
                <dt>Attached</dt>
                <dd>{target.kind === 'quote' ? <a href={`/api/studio/quotes/${target.id}/pdf`} target="_blank" rel="noopener">{f.name}</a> : f.name}, {f.kb} KB</dd>
              </div>
            ))}
          </dl>
        )}
        {mail && !mail.from && (
          <p className="err">
            Your mailbox isn’t connected yet. <Link href="/studio/email">Connect it</Link>, it takes two minutes.
          </p>
        )}
        {mail?.blocked && <p className="err">{mail.blocked}</p>}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {said && (
          <p className="small" role="status">
            {said}
          </p>
        )}
        <div className="acts">
          <button type="submit" className="pill solid" disabled={!ready || pending || drawing}>
            {doing === 'send' ? 'Sending…' : 'Send'}
          </button>
          <button type="button" className="pill" disabled={!mail?.from || pending || drawing} onClick={() => act('test')}>
            {doing === 'test' ? 'Sending…' : 'Send me a test'}
          </button>
          <button type="button" className="pill quiet" disabled={pending} onClick={() => box.current?.close()}>
            Cancel
          </button>
        </div>
      </form>
      <MailPreview page={mail?.page ?? ''} subject={mail?.subject ?? 'Email'} busy={drawing} />
    </dialog>
  );
}
