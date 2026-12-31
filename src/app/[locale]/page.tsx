import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { Link } from '@/i18n/navigation';
import { Hero } from '@/components/site/Hero';
import { WorkSpread } from '@/components/site/WorkSpread';
import { About } from '@/components/site/About';
import { ServicesSummary } from '@/components/site/Services';
import { SiteFooter } from '@/components/site/SiteFooter';
import { PowerOn } from '@/components/site/retro/PowerOn';
import { Ticker } from '@/components/site/retro/Ticker';
import { IconArrow } from '@/components/icons';
import { getCosts, listServices } from '@/lib/catalog';
import { SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES } from '@/lib/coverage';

/** How much of the work the cover page shows; the rest lives on /portfolio. */
const PREVIEW = 5;

/** The cover page: a taste of each part of the site, each leading to its own page. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const [c, services, costs] = await Promise.all([getContent(), listServices({ publicOnly: true }), getCosts()]);
  const p = (b: Parameters<typeof pick>[0]) => pick(b, locale);

  // the coverages on offer, by name
  const offered = COVERAGES.filter((x) => services.some((s) => s.group === x.id)).map((x) => {
    const g = SERVICE_GROUPS.find((y) => y.id === x.id)!;
    return locale === 'en' ? g.en : g.es;
  });

  return (
    <main>
      <PowerOn />
      <Hero
        label={t('heroLabel')}
        title={p(c.hero.title)}
        line={p(c.hero.line)}
        seeWork={t('seeWork')}
        pause={t('pause')}
        play={t('play')}
        slides={c.hero.slides.map((s) => ({
          img: s.img,
          caption: p(s.caption),
        }))}
      />

      <Ticker items={[...offered, t('street'), t('landscapes')]} snow={!c.xmasOff} />

      <section className="sec gut" id="series">
        <div className="sechead">
          <h2>{t('workTitle')}</h2>
          {p(c.work.intro) && <p>{p(c.work.intro)}</p>}
        </div>
        <WorkSpread pieces={c.work.pieces.slice(0, PREVIEW)} />
        <div className="seeall">
          <Link className="pill" href="/portfolio">
            {t('seeAllWork')}
            <IconArrow />
          </Link>
        </div>
      </section>

      <ServicesSummary services={services} lang={locale === 'en' ? 'en' : 'es'} phone={c.contact.phone} launchLabel={costs.launchLabel} prices={!c.servicesOff?.prices} />

      <About c={c} />

      <SiteFooter />
    </main>
  );
}
