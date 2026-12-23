import { getTranslations } from 'next-intl/server';
import { Flash } from '@/components/site/retro/Marks';
import { Link } from '@/i18n/navigation';

/* Lost visitors are often clients with a half-copied link: offer home and the code page. */
export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <main className="access">
      <div className="safe" />
      <Flash className="lost" />
      <div className="acc gut" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
        <div>
          <h1>{t('title')}</h1>
          <p className="lede">{t('text')}</p>
          <p className="svacts">
            <Link className="pill solid" href="/">
              {t('home')}
            </Link>
            <Link className="pill" href="/access">
              {t('access')}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
