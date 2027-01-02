import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Page } from '@/components/m3/Page';
import { Ask } from '@/components/m3/services/Ask';
import { Portrait } from '@/components/m3/site/AboutBlock';
import { Footer } from '@/components/m3/site/Footer';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { aboutMeta } from '@/lib/reading-meta';

export const generateMetadata = aboutMeta;

/** Caleb's story, whole. */
export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, c] = await Promise.all([getTranslations('services'), getContent()]);
  const more = pick(c.about.p2, locale);
  return (
    <Page>
      <section className="a-page">
        <div className="words">
          <h1 className="t-hero">{pick(c.about.title, locale)}</h1>
          <p className="t-lede muted">{pick(c.about.p1, locale)}</p>
          <Ask contact={c.contact} text={t('ctaText')} label={t('cta')} />
        </div>
        <Portrait c={c} eager />
      </section>
      {more && (
        <section className="a-more">
          <div className="m-card tertiary">
            <i className="deco" aria-hidden="true" />
            <p>{more}</p>
          </div>
        </section>
      )}
      <Footer />
    </Page>
  );
}
