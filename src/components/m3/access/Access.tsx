'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { freshPage } from '@/lib/stale-page';
import { openLinkDressed, unlockDressed, type OpenResult } from '@/app/expressive/[locale]/access/actions';
import { SiteImage } from '@/components/site/SiteImage';
import { useRouter } from '@/i18n/navigation';
import { CODE_LENGTH, normalizeCode } from '@/lib/codes';
import type { Img } from '@/lib/content-types';
import { readLinkToken } from '@/lib/gallery-link';
import { whatsappLink } from '@/lib/pricing';
import { SymArrowForward, SymError, SymKey, SymWhatsapp } from '../icons';
import { Load } from '../Load';
import { shapeVar, type ShapeId } from '../shape';
import { calm } from '../spring';
import { CodeCells } from './CodeCells';
import { Reveal, type Opened } from './Reveal';

type Msg = { key: 'hint' | 'ended' | 'checking' | 'opening' | 'welcome' | 'wrong' | 'linkoff' | 'blocked' | 'preparing' | 'error' | 'expired'; date?: string; err?: boolean };

/** The big photo takes one more of these with each character, and with all six it is round and ready. */
const STEPS: ShapeId[] = ['cookie9', 'clover4', 'cookie7', 'gem', 'clover8', 'cookie12', 'circle'];
/** How long the reveal waits for its photos. */
const PATIENCE = 700;

const loaded = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
};

export function Access({ phone, ended, photo }: { phone: string; ended: boolean; photo: Img | null }) {
  const t = useTranslations('access');
  const tk = useTranslations('m3.access');
  const format = useFormatter();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<Msg>({ key: ended ? 'ended' : 'hint' });
  const [, start] = useTransition();
  const [waiting, setWaiting] = useState<'checking' | 'opening' | null>(null);
  const [retry, setRetry] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const cells = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const link = useRef('');

  const busy = waiting !== null;
  const dateLong = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  const attempt = (ask: () => Promise<OpenResult>, how: 'checking' | 'opening', failed?: (r: OpenResult) => void) => {
    setMsg({ key: how });
    setWaiting(how);
    setRetry(null);
    start(async () => {
      const r = await ask().catch((): OpenResult => ({ status: 'error' }));
      if (r.status === 'ok') {
        router.prefetch({ pathname: '/gallery/[id]', params: { id: r.reveal.id } });
        const photos = [r.reveal.cover, ...r.dress.photos.map((p) => p.src)].filter((s) => s !== null);
        await Promise.race([Promise.all(photos.map(loaded)), new Promise((done) => setTimeout(done, PATIENCE))]);
        // it opens out of the big photo, or of the code where that one is not in sight
        const a = art.current?.getBoundingClientRect();
        const from = a && a.width > 0 && a.top + a.height / 2 < window.innerHeight ? a : (cells.current?.getBoundingClientRect() ?? null);
        setMsg({ key: 'welcome' });
        setOpened({ ...r.reveal, ...r.dress, from: from ? { x: from.left + from.width / 2, y: from.top + from.height / 2, size: Math.min(from.width, from.height) } : null });
        return;
      }
      failed?.(r);
      setWaiting(null);
      if (r.status === 'expired') setMsg({ key: 'expired', date: r.closedOn, err: true });
      else setMsg({ key: r.status, err: true });
      if (r.status === 'wrong') requestAnimationFrame(() => input.current?.focus());
    });
  };

  const openByLink = (token: string) => {
    // it stays in the address, so reloading opens the gallery again
    attempt(
      () => freshPage(() => openLinkDressed(token)),
      'opening',
      (r) => {
        if (r.status === 'preparing' || r.status === 'error') setRetry(token);
        else history.replaceState(history.state, '', window.location.pathname);
      },
    );
  };

  // The link of a gallery is /access#TOKEN and opens it; /access#CODE, in older emails, fills the
  // code in. What follows # never reaches the server logs.
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (!h) return false;
      if (readLinkToken(h)) {
        if (link.current !== h) {
          link.current = h;
          openByLink(h);
        }
        return true;
      }
      history.replaceState(history.state, '', window.location.pathname);
      setCode(normalizeCode(h));
      setMsg({ key: 'hint' });
      input.current?.focus();
      return true;
    };
    // on a phone the field waits to be touched: focus without its keyboard would only hide the places
    if (!fromHash() && window.matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true });
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // refused: the cells shake
  useEffect(() => {
    if (!msg.err || calm()) return;
    cells.current?.animate([0, -14, 12, -8, 5, -2, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 420, easing: 'ease-out' });
  }, [msg]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < CODE_LENGTH || busy) return;
    attempt(() => freshPage(() => unlockDressed(code), code), 'checking');
  };

  const byLink = waiting === 'opening';
  const words = msg.key === 'expired' ? t('expired', { date: dateLong(msg.date!) }) : t(msg.key);
  const step = busy ? CODE_LENGTH : code.length;

  return (
    <section className="k-door" data-busy={busy || undefined}>
      <div className="words">
        <h1 className="t-display-l em">{t('title')}</h1>
        <p className="t-lede muted">{t('lede')}</p>
        <form onSubmit={submit} autoComplete="off" noValidate>
          <label className="t-title-m em" htmlFor="code">
            {t('label')}
          </label>
          <div ref={cells}>
            <CodeCells
              id="code"
              value={code}
              inputRef={input}
              label={t('label')}
              describedBy="code-msg"
              wrong={msg.key === 'wrong'}
              busy={busy}
              onChange={(c) => {
                setCode(c);
                setMsg({ key: 'hint' });
                setRetry(null);
              }}
            />
          </div>
          <p id="code-msg" className="say t-body-l" data-err={msg.err || undefined} data-note={msg.key === 'ended' || undefined} role="status">
            {msg.err && <SymError fill />}
            <span>{words}</span>
          </p>
          <div className="acts">
            {retry ? (
              <button type="button" className="m-btn m m-state go" onClick={() => openByLink(retry)}>
                {tk('retry')}
              </button>
            ) : (
              <button type="submit" className="m-btn m m-state go" disabled={code.length < CODE_LENGTH && !busy} aria-disabled={busy || undefined}>
                <span>{t('go')}</span>
                <SymArrowForward />
                {busy && <Load size={40} label={t(byLink ? 'opening' : 'checking')} />}
              </button>
            )}
            {phone && (
              <a className="m-btn text m m-state help" href={whatsappLink(phone, t('helpText'))} target="_blank" rel="noopener noreferrer">
                <SymWhatsapp />
                {t('help')}
              </a>
            )}
          </div>
        </form>
      </div>

      <div className="k-art" aria-hidden="true">
        <div className="big" ref={art} style={{ '--as': shapeVar(STEPS[step]), '--turn': `${step * 24}deg` } as React.CSSProperties}>
          <div className="still">{photo ? <SiteImage img={photo} alt="" sizes="(max-width: 839px) 100vw, 50vw" quality={82} priority /> : <SymKey fill />}</div>
        </div>
        <div className="key">{busy ? <Load size={72} /> : <SymKey fill />}</div>
      </div>

      {opened && <Reveal album={opened} />}
    </section>
  );
}
