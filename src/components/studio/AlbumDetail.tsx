'use client';

import { useEffect, useRef, useState, useTransition, type ReactElement } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { addLeftOut, changeCode, changeLink, close, extend, removeAlbum, retryProcessing, switchReminder, sync } from '@/app/studio/actions';
import { albumState, daysLeft, fmt, local, stateLabel, TZ } from '@/lib/studio-format';
import { categoryLabel, type Category } from '@/lib/categories';
import { deliveryChat, deliveryEmail } from '@/lib/email/delivery';
import { isLocalUrl } from '@/lib/email/frame';
import { accessUrl } from '@/lib/gallery-link';
import { whatsappLink } from '@/lib/pricing';
import { ratioOf } from '@/lib/photo-rows';
import { remindAt, reminderState } from '@/lib/reminder';
import type { KnownClient } from '@/lib/mail-types';
import type { LeftOut } from '@/lib/left-out';
import type { NamedPalette } from '@/lib/palette';
import { AlbumDetails, type AlbumFacts, type AlbumPhoto } from './AlbumDetails';
import { CodeField } from './CodeField';
import { LeftOutCard } from './LeftOutCard';
import { PhotoOrder } from './PhotoOrder';
import { MailComposer } from './MailComposer';
import { useAsk } from './Ask';
import { Card, Confirm, Field, Fields, State, Switch, Wrong } from './form';
import { Cell } from './photos';
import { Tabs } from './Tabs';
import { Fold } from './motion';
import {
  SymAdd,
  SymArrowBack,
  SymCheckCircle,
  SymCloudSync,
  SymContentCopy,
  SymDelete,
  SymDownload,
  SymEdit,
  SymError,
  SymEvent,
  SymFavorite,
  SymFolderZip,
  SymHideImage,
  SymHistory,
  SymKey,
  SymLink,
  SymLinkOff,
  SymLock,
  SymLockOpen,
  SymMail,
  SymNotifications,
  SymOpenInNew,
  SymPhotoLibrary,
  SymRefresh,
  SymSend,
  SymSync,
  SymWhatsapp,
  type SymProps,
} from '@/components/m3/icons';
import { BACK, Page } from '@/components/m3/Page';
import { useSnack } from '@/components/m3/Snack';
import { Tip } from '@/components/m3/Tip';
import { WavyLine } from '@/components/m3/Wavy';

interface Props {
  siteUrl: string;
  album: AlbumFacts & {
    status: string;
    expiresAt: string;
    processed: number;
    publishError: string | null;
    customOrder: boolean;
    leftOut: LeftOut[];
    clientEmail: string;
    deliveryNote: string;
    deliveredAt: string | null;
    reminder: boolean;
    remindedFor: string | null;
  };
  clients: KnownClient[];
  categories: Category[];
  /** the ones albums already have */
  used: Category[];
  palettes: NamedPalette[];
  code: string;
  guestCode: string | null;
  /** The token of the link that opens it without the code. */
  link: string;
  linkOn: boolean;
  counts: { unlocks: number; zips: number; singles: number };
  photos: AlbumPhoto[];
  chapters: { id: string; name: string }[];
  favourites: string[];
  events: { id: number; type: string; detail: string; at: string }[];
}

/** What happened, and its icon. */
const EVENTS: Record<string, [string, (p: SymProps) => ReactElement]> = {
  unlock: ['Unlocked', SymLockOpen],
  download: ['Downloaded', SymDownload],
  zip: ['Downloaded ZIP', SymFolderZip],
  favourite: ['Favourited', SymFavorite],
  unfavourite: ['Removed favourite', SymFavorite],
  published: ['Published', SymCheckCircle],
  emailed: ['Sent by email', SymMail],
  reminded: ['Reminder sent', SymNotifications],
  reminder_failed: ['Reminder not sent', SymError],
  synced: ['Synced from Drive', SymCloudSync],
  taken_out: ['Taken out', SymHideImage],
  extended: ['Extended', SymEvent],
  reopened: ['Reopened', SymLockOpen],
  reordered: ['Reordered', SymPhotoLibrary],
  closed: ['Closed', SymLock],
  code_changed: ['Code changed', SymKey],
  link_on: ['Link on', SymLink],
  link_off: ['Link off', SymLinkOff],
  link_changed: ['New link', SymLink],
};

const IS = { live: 'on', exp: 'warn', processing: 'warn', error: 'bad', closed: 'off' } as const;
type Part = 'photos' | 'hearts' | 'out' | 'log';

const when = (iso: string) => {
  const hm = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const day = local(iso);
  if (day === local(new Date())) return `Today, ${hm}`;
  if (day === local(new Date(Date.now() - 864e5))) return `Yesterday, ${hm}`;
  return `${fmt(day).replace(/ \d{4}$/, '')}, ${hm}`;
};

export function AlbumDetail({ siteUrl, album: a, clients, categories, used, palettes, code, guestCode, link, linkOn, counts, photos, chapters, favourites, events }: Props) {
  const router = useRouter();
  const toast = useSnack();
  const sure = useAsk();
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState<null | 'rotate' | 'link' | 'revoke' | 'guest'>(null);
  const asked = useRef(ask);
  asked.current = ask;
  const [newCode, setNewCode] = useState('');
  const [newOk, setNewOk] = useState(false);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const s = albumState(a);
  const favPhotos = favourites.map((id) => photos.find((p) => p.id === id)).filter((p): p is Props['photos'][number] => !!p);
  const [mailing, setMailing] = useState<false | 'delivery' | 'reminder'>(false);
  const [part, setPart] = useState<Part>('photos');
  // the last of the ones left out was put in: its part goes away
  const at = part === 'out' && !a.leftOut.length ? 'photos' : part;
  const remind = reminderState(a);
  const day = (d: Date) => fmt(d).replace(/ \d{4}$/, '');
  const reminderNote = {
    off: 'The client gets no reminder.',
    closed: 'The gallery is closed.',
    sent: `Sent. Closes on ${day(new Date(a.expiresAt))}. If you extend the gallery, another one goes for the new date.`,
    undelivered: 'Goes 7 days before it closes, once you have sent the gallery by email.',
    late: 'Not needed: you sent the gallery in its last week, with its closing date.',
    waiting: isLocalUrl(siteUrl) ? 'Waits until this site has a public address.' : remindAt(a.expiresAt) > new Date() ? `Goes on ${day(remindAt(a.expiresAt))} to ${a.clientEmail}.` : `Goes the next time it is between 8:00 and 19:00, to ${a.clientEmail}.`,
  }[remind];
  const message = { ...a, lang: a.emailLang === 'en' ? ('en' as const) : ('es' as const), until: local(a.expiresAt), code, link: linkOn ? link : null, note: a.deliveryNote };
  const text = () => deliveryEmail(message, siteUrl, { phone: '', instagram: '' }).text;
  const url = accessUrl(siteUrl, message.lang, link);
  const away = isLocalUrl(siteUrl);

  // While previews are being made, also of photos added to a live album, refresh every few seconds
  const making = a.status === 'processing' || (a.status === 'live' && a.processed < a.photoCount);
  useEffect(() => {
    // one being deleted is not asked for again: it would answer that it isn't there
    if (!making || leaving) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [making, leaving, router]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, done: string | ((r: Record<string, unknown>) => string)) =>
    start(async () => {
      setError('');
      const r = await fn().catch(() => ({ ok: false, error: 'It could not be saved. Reload the page and try again.' }));
      if (!r.ok) return setError(r.error ?? 'Something went wrong.');
      setAsk(null);
      setNewCode('');
      toast(typeof done === 'string' ? done : done(r));
      router.refresh();
    });

  const copy = (text: string, label: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${label} copied`),
      () => toast('Select and copy it manually'),
    );

  const askFor = (what: typeof ask) => (setError(''), setNewCode(''), setNewOk(false), setAsk(what));
  const no = () => (setError(''), setAsk(null));
  const remove = async () => {
    if (!(await sure({ title: 'Delete this album?', text: 'It leaves the site with its codes, previews, favourites and activity. This can’t be undone. Your photos in Drive stay.', yes: 'Delete it', bad: true }))) return;
    start(async () => {
      setError('');
      setLeaving(true);
      const r = await removeAlbum(a.id).catch(() => ({ ok: false as const, error: 'It could not be deleted. Reload the page and try again.' }));
      if (!r.ok) return setLeaving(false), setError(r.error);
      // Back doesn't return to what is gone
      router.replace('/studio', { transitionTypes: BACK });
    });
  };
  const shut = s === 'closed';
  const early = shut || s === 'processing';
  const parts: [Part, string, (p: SymProps) => ReactElement, number?][] = [
    ['photos', 'Photos', SymPhotoLibrary],
    ['hearts', 'Favourites', SymFavorite],
    ...(a.leftOut.length ? [['out', 'Left out', SymHideImage, a.leftOut.length] as [Part, string, (p: SymProps) => ReactElement, number]] : []),
    ['log', 'Activity', SymHistory],
  ];

  return (
    <Page className="s-page">
      <header className="s-head">
        <Link className="m-icon m-state s-back" href="/studio" transitionTypes={BACK} aria-label="All albums" data-tip="">
          <SymArrowBack />
          <Tip at="below">All albums</Tip>
        </Link>
        <div className="grow">
          <div className="al-title">
            <h1 className="t-headline-l em">{a.name}</h1>
            <State is={IS[s]}>{stateLabel(a)}</State>
          </div>
          <p className="t-body-l">{[categoryLabel(a.eventType, 'en', categories), a.eventDate && fmt(a.eventDate), a.place].filter(Boolean).join(', ')}</p>
        </div>
        <div className="s-acts al-acts">
          {/* until it is sent, what matters most is sending it */}
          <a className={`m-btn m-state${a.deliveredAt && !shut ? '' : ' tonal'}`} href={`/access#${code}`} target="_blank" rel="noopener">
            <SymOpenInNew />
            Open as client
          </a>
          <button type="button" className="m-btn tonal m-state" disabled={pending} onClick={() => run(() => sync(a.id), (r) => `Drive checked: ${r.added} new, ${r.removed} removed, ${r.changed} updated`)}>
            <SymSync />
            Sync from Drive
          </button>
          <button type="button" className="m-icon m-state" aria-label="Delete album" data-tip="" disabled={pending} onClick={remove}>
            <SymDelete />
            <Tip at="below">Delete album</Tip>
          </button>
        </div>
      </header>

      {error && !ask && (
        <div className="s-err al-err" role="alert">
          <SymError fill />
          <span className="grow">{error}</span>
          <button type="button" className="m-btn text xs m-state" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="al-cols">
        <div className="s-side al-side">
          <Card tone="primary" title="Access" className="al-access">
            <button type="button" className={`al-code m-state${shut ? ' shut' : ''}`} aria-label={`Copy code ${code}`} title="Copy code" onClick={() => copy(code, 'Code')}>
              <span className="t-display-m em">{code}</span>
              <SymContentCopy />
            </button>
            <p className="t-body-m">
              {shut
                ? `Closed. The code no longer works. Reopen to give access until ${fmt(new Date(Date.now() + 30 * 864e5))}.`
                : `Works until ${fmt(a.expiresAt)}, ${daysLeft(a.expiresAt)} days from today.`}
            </p>
            <div className="s-acts">
              <button type="button" className="m-btn tonal m-state" disabled={pending} onClick={() => run(() => extend(a.id, 30), shut ? 'Gallery reopened for 30 days' : 'Extended 30 days')}>
                {shut ? 'Reopen for 30 days' : 'Extend 30 days'}
              </button>
              <button type="button" className="m-btn text m-state" onClick={() => askFor('rotate')}>
                Change code
              </button>
              {!shut && (
                <button type="button" className="m-btn text m-state" onClick={() => askFor('revoke')}>
                  Close gallery
                </button>
              )}
            </div>
            <Fold open={ask === 'rotate'}>
              <Confirm yes="Save new code" ready={newOk} pending={pending} error={error} onNo={no} onYes={() => run(() => changeCode(a.id, 'client', newCode), 'Code changed. The old one no longer works')}>
                <p>The current code stops working on every device that used it. Send the client the new one.</p>
                <Fields>
                  <CodeField
                    id="rcode"
                    label="New code"
                    size="full"
                    albumId={a.id}
                    idle="6 letters or numbers."
                    value={newCode}
                    onChange={(v, st) => {
                      // closing, it may still hear about the code it was checking
                      if (asked.current !== 'rotate') return;
                      setNewCode(v);
                      setNewOk(st.ok);
                    }}
                  />
                </Fields>
              </Confirm>
            </Fold>
            <Fold open={ask === 'revoke'}>
              <Confirm yes="Close it" pending={pending} error={error} onNo={no} onYes={() => run(() => close(a.id), 'Gallery closed')}>
                <p>The client loses access right away. Photos stay in Drive and you can reopen it later.</p>
              </Confirm>
            </Fold>
            <Fields>
              <Switch
                size="full"
                label="Opens without the code"
                hint={linkOn ? 'Whoever has the link gets in as the client and can download. It ends with the gallery, like the code.' : 'Off. Clients get in with the code.'}
                on={linkOn}
                disabled={pending || shut}
                set={(on) => run(() => changeLink(a.id, on ? 'on' : 'off'), on ? 'Link on' : 'Link off. The code still works')}
              />
              <Field id="alink" group label="Access link" size="full" hint={linkOn && away && 'This site has no public address yet (Settings, Site address), so the link only opens on this computer.'}>
                {linkOn && <span className="al-url">{url}</span>}
                <span className="s-acts al-in">
                  {linkOn && (
                    <>
                      <button type="button" className="m-btn tonal m-state" disabled={shut} onClick={() => copy(url, 'Link')}>
                        <SymContentCopy />
                        Copy link
                      </button>
                      <a className="m-btn tonal m-state" aria-disabled={away || s !== 'live'} href={away || s !== 'live' ? undefined : whatsappLink('', deliveryChat(message, siteUrl))} target="_blank" rel="noopener noreferrer">
                        <SymWhatsapp />
                        WhatsApp
                      </a>
                    </>
                  )}
                  <button type="button" className="m-btn text m-state" disabled={shut} onClick={() => askFor('link')}>
                    New link
                  </button>
                </span>
              </Field>
              <div className={`s-f full${guestCode ? '' : ' al-row'}`} role="group" aria-labelledby="aguest">
                <span className="s-lbl" id="aguest">
                  Guest code, only to look
                </span>
                <span className={`s-acts${guestCode ? ' al-in' : ''}`}>
                  {guestCode && (
                    <button type="button" className="m-btn tonal m-state al-guest" aria-label={`Copy guest code ${guestCode}`} title="Copy guest code" onClick={() => copy(guestCode, 'Guest code')}>
                      {guestCode}
                      <SymContentCopy />
                    </button>
                  )}
                  {guestCode ? (
                    <>
                      <button type="button" className="m-icon m-state" aria-label="Change the guest code" data-tip="" onClick={() => askFor('guest')}>
                        <SymEdit />
                        <Tip>Change</Tip>
                      </button>
                      <button type="button" className="m-icon m-state" aria-label="Remove the guest code" data-tip="" disabled={pending} onClick={() => run(() => changeCode(a.id, 'guest', null), 'Guest code removed')}>
                        <SymDelete />
                        <Tip>Remove</Tip>
                      </button>
                    </>
                  ) : (
                    <button type="button" className="m-btn tonal m-state" onClick={() => askFor('guest')}>
                      <SymAdd />
                      Add
                    </button>
                  )}
                </span>
              </div>
            </Fields>
            <Fold open={ask === 'link'}>
              <Confirm yes="Make a new link" pending={pending} error={error} onNo={no} onYes={() => run(() => changeLink(a.id, 'new'), 'New link ready. The old one no longer works')}>
                <p>The current link stops working, also in the emails you already sent, and whoever came in with it has to open the new one. The code stays the same.</p>
              </Confirm>
            </Fold>
            <Fold open={ask === 'guest'}>
              <Confirm yes="Save guest code" ready={newOk && newCode !== code} pending={pending} error={error} onNo={no} onYes={() => run(() => changeCode(a.id, 'guest', newCode), 'Guest code saved')}>
                <p>Guests can look and heart favourites, but not download.</p>
                <Fields>
                  <CodeField
                    id="gcode"
                    label="Guest code"
                    size="full"
                    albumId={a.id}
                    idle="6 letters or numbers."
                    bad={newCode && newCode === code ? 'Use a different code from the client’s.' : undefined}
                    value={newCode}
                    onChange={(v, st) => {
                      if (asked.current !== 'guest') return;
                      setNewCode(v);
                      setNewOk(st.ok);
                    }}
                  />
                </Fields>
              </Confirm>
            </Fold>
          </Card>

          <Card title="Delivery" className="al-send" aside={<State is={a.deliveredAt ? 'on' : 'off'}>{a.deliveredAt ? 'Sent' : 'Not sent yet'}</State>}>
            <p className="t-body-m muted">{a.deliveredAt ? `${when(a.deliveredAt)}, to ${a.clientEmail}.` : 'The code, the link and the cover, in the colours of this gallery.'}</p>
            <div className="s-acts">
              <button type="button" className={`m-btn m-state${a.deliveredAt ? ' tonal' : ''}`} disabled={early} onClick={() => setMailing('delivery')}>
                <SymSend />
                {a.deliveredAt ? 'Send again' : 'Send by email'}
              </button>
              <button type="button" className="m-btn text m-state" onClick={() => copy(text(), 'Message')}>
                Copy as text
              </button>
            </div>
            <Fields>
              <Switch size="full" label="Reminder before it closes" hint={reminderNote} on={a.reminder} disabled={pending || shut} set={(on) => run(() => switchReminder(a.id, on), on ? 'Reminder on' : 'Reminder off')} />
            </Fields>
            <div className="s-acts">
              <button type="button" className="m-btn text m-state" disabled={early} onClick={() => setMailing('reminder')}>
                See the reminder or send it now
              </button>
            </div>
          </Card>

          <dl className="al-figs">
            {(
              [
                [a.photoCount, 'photos'],
                [counts.unlocks, 'unlocks'],
                [favourites.length, 'favourites'],
                [counts.zips, 'ZIP downloads'],
                [counts.singles, 'single downloads'],
              ] as const
            ).map(([v, l]) => (
              <div key={l}>
                <dt className="t-label-l">{l}</dt>
                <dd className="t-headline-m em">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="s-stack al-about">
          {(s === 'processing' || s === 'error') && (
            <Card
              title={s === 'processing' ? 'Making previews' : 'Needs attention'}
              hint={`${a.processed} of ${a.photoCount} photos from "${a.driveFolderName}"`}
              aside={
                s === 'error' && (
                  <button type="button" className="m-btn tonal m-state" disabled={pending} onClick={() => run(() => retryProcessing(a.id), 'Retrying the failed photos')}>
                    <SymRefresh />
                    Retry
                  </button>
                )
              }
            >
              <WavyLine value={a.processed / Math.max(1, a.photoCount)} label="Previews made" />
              <Wrong>{a.publishError}</Wrong>
            </Card>
          )}
          <AlbumDetails album={a} photos={photos} chapters={chapters} categories={categories} used={used} palettes={palettes} toast={toast} />
        </div>

        <div className="s-stack al-parts">
          <Tabs label="What is in the album" current={at}>
            {parts.map(([id, name, Icon, n]) => (
              <button key={id} type="button" className="s-tab m-state" aria-pressed={id === at} onClick={() => setPart(id)}>
                <Icon fill={id === at} />
                {name}
                {n !== undefined && <small>{n}</small>}
              </button>
            ))}
          </Tabs>
          {/* it stays drawn, so an order that isn't saved is still there on coming back */}
          {photos.length > 0 && <PhotoOrder hidden={at !== 'photos'} albumId={a.id} photos={photos} chapters={chapters} custom={a.customOrder} favourites={favourites} toast={toast} />}
          {at === 'photos' && !photos.length && <None icon={SymPhotoLibrary}>{making ? 'Its photos are still being prepared.' : 'No photos yet.'}</None>}
          {at === 'hearts' &&
            (favPhotos.length ? (
              <Card
                title="Client favourites"
                hint="Useful for prints or an album layout."
                aside={
                  <button type="button" className="m-btn tonal m-state" onClick={() => copy(favPhotos.map((p) => p.name).join('\n'), 'File names')}>
                    <SymContentCopy />
                    Copy file names
                  </button>
                }
              >
                <div className="shots named al-seen">
                  {favPhotos.map((p) => (
                    <Cell key={p.id} ratio={ratioOf(p)}>
                      <div className="shot">
                        <img src={p.thumb} alt="" loading="lazy" />
                      </div>
                      <span className="cname">{p.name}</span>
                    </Cell>
                  ))}
                </div>
              </Card>
            ) : (
              <None icon={SymFavorite}>No favourites yet. The photos the client hearts come here, with their file names to copy for prints or an album layout.</None>
            ))}
          {at === 'out' && <LeftOutCard photos={a.leftOut} pending={pending} onAdd={(ids) => run(() => addLeftOut(a.id, ids), (r) => `${r.added} added to the album`)} />}
          {at === 'log' &&
            (events.length ? (
              <Card title="Activity">
                <ul className="al-log">
                  {events.map((e) => {
                    const [name, Icon] = EVENTS[e.type] ?? [e.type, SymHistory];
                    return (
                      <li key={e.id}>
                        <Icon />
                        <time className="t-body-m muted" dateTime={e.at}>
                          {when(e.at)}
                        </time>
                        <b>{name}</b>
                        {e.detail && <span className="t-body-m muted">{e.detail}</span>}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ) : (
              <None icon={SymHistory}>Nothing yet. Each time someone enters or downloads, it is written here.</None>
            ))}
        </div>
      </div>

      {mailing && (
        <MailComposer
          key={mailing}
          target={mailing === 'reminder' ? { kind: 'reminder', id: a.id } : { kind: 'delivery', id: a.id, note: a.deliveryNote }}
          to={a.clientEmail}
          clients={clients}
          onClose={() => setMailing(false)}
          onSent={(to) => {
            setMailing(false);
            toast(`Sent to ${to}`);
            router.refresh();
          }}
        />
      )}
    </Page>
  );
}

/** What a part says while it is empty. */
const None = ({ icon: Icon, children }: { icon: (p: SymProps) => ReactElement; children: string }) => (
  <div className="s-none">
    <span className="m-shape" aria-hidden="true">
      <Icon />
    </span>
    <p className="t-body-l">{children}</p>
  </div>
);
