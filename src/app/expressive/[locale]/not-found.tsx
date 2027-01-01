import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SymHome, SymKey } from '@/components/m3/icons';
import { Page, THROUGH } from '@/components/m3/Page';
import { Lost } from '@/components/m3/services/Lost';
import '@/components/m3/services/lost.css';

/* Lost visitors are often clients with a half-copied link: offer home and the code page. */
export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <Page className="c-lost">
      <Lost />
      <h1 className="t-display-l em">{t('title')}</h1>
      <p className="t-lede muted">{t('text')}</p>
      <div className="m-group">
        <Link className="m-btn m m-state" href="/" transitionTypes={THROUGH}>
          <SymHome />
          {t('home')}
        </Link>
        <Link className="m-btn tonal m m-state" href="/access" transitionTypes={THROUGH}>
          <SymKey />
          {t('access')}
        </Link>
      </div>
    </Page>
  );
}
