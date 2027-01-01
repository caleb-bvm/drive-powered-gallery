'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { acceptQuote } from '@/app/[locale]/quote/[token]/actions';
import { Link } from '@/i18n/navigation';
import { SymCheck, SymPrint, SymWhatsapp } from '../icons';
import { Load } from '../Load';
import { Sheet } from '../Sheet';
import { calm } from '../spring';

/**
 * Accepting the quote: a button under the total and, on phones, a bar at the bottom
 * that keeps the total and the button in reach until that one comes into view. Either
 * asks first, with what it means. Once it can't be accepted, only the page is left.
 */
export function Accept({ token, can, wa, total, note }: { token: string; can: boolean; /** To write to him when it fails. */ wa: string; total: string; note: string }) {
  const t = useTranslations('quote');
  const tk = useTranslations('m3.quote');
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [near, setNear] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const own = useRef<HTMLDivElement>(null);
  const answered = useRef(false);

  useEffect(() => {
    const el = own.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '0px 0px -80px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [can]);

  // the answer is at the top of the page; focus can only go there once the dialog has closed
  useEffect(() => {
    if (can || !answered.current) return;
    const id = setTimeout(() => {
      answered.current = false;
      window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
      document.getElementById('q-state')?.focus({ preventScroll: true });
    }, 240);
    return () => clearTimeout(id);
  }, [can]);

  const ask = () => {
    setError(false);
    setAsking(true);
  };
  const accept = () =>
    start(async () => {
      setError(false);
      const r = await acceptQuote(token).catch(() => 'missing' as const);
      if (r !== 'accepted' && r !== 'expired') return setError(true);
      answered.current = true;
      setAsking(false);
      router.refresh();
    });

  return (
    <>
      {can && (
        <div className="own" ref={own}>
          <button type="button" className="m-btn m m-state" aria-haspopup="dialog" onClick={ask}>
            <SymCheck />
            {t('accept')}
          </button>
          <p className="t-body-m">{note}</p>
        </div>
      )}
      {can && (
        <div className="q-dock" data-away={near || undefined} inert={near}>
          <p>
            <small>{t('total')}</small>
            <b className="t-headline-s em">{total}</b>
          </p>
          <button type="button" className="m-btn m m-state" aria-haspopup="dialog" onClick={ask}>
            {t('accept')}
          </button>
        </div>
      )}
      <Sheet open={asking} onClose={() => !pending && setAsking(false)} label={tk('confirmTitle')} className="q-ask">
        <span className="mark" aria-hidden="true">
          {pending ? <Load size={44} /> : <SymCheck />}
        </span>
        <h2 className="t-headline-m em">{tk('confirmTitle')}</h2>
        <p className="t-display-m em sum">{total}</p>
        <p className="muted">{note}</p>
        <p className="muted">
          <Link href="/terms" target="_blank">
            {t('terms')}
          </Link>
        </p>
        {error && (
          <p className="bad" role="alert">
            {t('acceptFailed')}
          </p>
        )}
        <div className="acts">
          <button type="button" className="m-btn m m-state" onClick={accept} disabled={pending}>
            {pending ? t('accepting') : t('accept')}
          </button>
          {error && (
            <a className="m-btn tonal m m-state" href={wa} target="_blank" rel="noopener noreferrer">
              <SymWhatsapp />
              {t('question')}
            </a>
          )}
          <button type="button" className="m-btn text m m-state" onClick={() => setAsking(false)} disabled={pending}>
            {tk('later')}
          </button>
        </div>
      </Sheet>
    </>
  );
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="m-btn outlined m m-state" onClick={() => window.print()}>
      <SymPrint />
      {label}
    </button>
  );
}
