'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { acceptQuote } from '@/app/[locale]/quote/[token]/actions';

export function AcceptQuote({ token, note }: { token: string; note: string }) {
  const t = useTranslations('quote');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const accept = () =>
    start(async () => {
      setError('');
      const r = await acceptQuote(token);
      if (r === 'accepted' || r === 'expired') return router.refresh();
      setError(t('acceptFailed'));
    });
  return (
    <div className="qaccept">
      <button className="pill solid" onClick={accept} disabled={pending}>
        {pending ? t('accepting') : t('accept')}
      </button>
      <p className="small">{note}</p>
      {error && (
        <p className="small" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button className="pill quiet" onClick={() => window.print()}>
      {label}
    </button>
  );
}
