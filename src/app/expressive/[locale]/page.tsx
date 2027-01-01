import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SymArrowForward, SymWhatsapp } from '@/components/m3/icons';
import { Page, THROUGH } from '@/components/m3/Page';
import { AboutBlock } from '@/components/m3/site/AboutBlock';
import { Footer } from '@/components/m3/site/Footer';
import { Hero } from '@/components/m3/site/Hero';
import { ServiceCards } from '@/components/m3/site/ServiceCards';
import { Work } from '@/components/m3/site/Work';
import { getCosts, listServices } from '@/lib/catalog';
import { getContent } from '@/lib/content';
import { doorPhotos, hasSeries, pick } from '@/lib/content-types';
import { coverages } from '@/lib/offer';
import { whatsappLink } from '@/lib/pricing';
import '@/components/m3/site/home.css';

/** The cover page: who he is and what he sees, then a taste of each part of the site. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, ts, c, services, costs] = await Promise.all([getTranslations('home'), getTranslations('services'), getContent(), listServices({ publicOnly: true }), getCosts()]);
  const p = (b: Parameters<typeof pick>[0]) => pick(b, locale);
  const prices = !c.servicesOff?.prices;
  const offered = coverages(services).map((x) => x.id);
  const title = p(c.hero.title);
  // a line with nothing but a dot is one he left empty
  const line = /[\p{L}\p{N}]/u.test(p(c.hero.line)) ? p(c.hero.line) : '';
  // without opening photos, the first ones of his work
  const slides = c.hero.slides.length ? c.hero.slides.map((s) => ({ img: s.img, caption: p(s.caption) })) : c.work.pieces.slice(0, 3).map((w) => ({ img: w.img, caption: p(w.title) }));

  return (
    <Page>
      <section className="h-hero">
        <div className="words">
          <div className="say">
            {/* the longest word fits in its column, and a long title takes less of the screen */}
            <h1 className="t-hero" style={{ '--word': Math.max(...title.split(/\s+/).map((w) => w.length)), '--much': title.length > 60 ? 0.72 : 1 } as React.CSSProperties}>
              {title}
            </h1>
            {line && <p className="t-lede muted">{line}</p>}
          </div>
          <div className="m-group">
            <Link className="m-btn m m-state" href="/portfolio" transitionTypes={THROUGH}>
              {t('seeWork')}
              <SymArrowForward />
            </Link>
            {offered.length > 0 && (
              <Link className="m-btn tonal m m-state" href="/services" transitionTypes={THROUGH}>
                {ts(prices ? 'title' : 'titlePlain')}
              </Link>
            )}
          </div>
        </div>
        <Hero slides={slides} />
      </section>

      {c.work.pieces.length > 0 && (
        <section className="m3-sec" id="series" aria-labelledby="work-title">
          <div className="m3-head">
            <h2 className="t-display-l em" id="work-title">
              {t('workTitle')}
            </h2>
            {p(c.work.intro) && <p className="t-lede muted">{p(c.work.intro)}</p>}
            <Link className="m-btn tonal m m-state" href="/portfolio" transitionTypes={THROUGH}>
              {t('seeAllWork')}
              <SymArrowForward />
            </Link>
          </div>
          <Work label={t('workTitle')} items={c.work.pieces.map((w) => ({ img: w.img, title: p(w.title), meta: p(w.meta), slug: hasSeries(w) ? w.slug : undefined }))} />
        </section>
      )}

      {offered.length > 0 && (
        <section className="m3-sec" id="services" aria-labelledby="sv-title">
          <div className="m3-head">
            <h2 className="t-display-l em" id="sv-title">
              {ts(prices ? 'title' : 'titlePlain')}
            </h2>
            <a className="m-btn m m-state" href={whatsappLink(c.contact.phone, ts('ctaText'))} target="_blank" rel="noopener noreferrer">
              <SymWhatsapp />
              {ts('cta')}
            </a>
          </div>
          <ServiceCards services={services} lang={locale === 'en' ? 'en' : 'es'} prices={prices} launchLabel={costs.launchLabel} photos={doorPhotos(c, offered)} />
        </section>
      )}

      <AboutBlock c={c} />
      <Footer />
    </Page>
  );
}
