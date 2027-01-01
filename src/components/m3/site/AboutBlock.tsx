import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pick, type SiteContent } from '@/lib/content-types';
import { SiteImage } from '@/components/site/SiteImage';
import { SymArrowForward } from '../icons';
import { Morph, THROUGH } from '../Page';
import './about.css';

/** Who takes the photos: the portrait in a shape that turns as the page goes by, or, without one, three of the opening photos. */
export async function Portrait({ c, eager }: { c: SiteContent; eager?: boolean }) {
  const t = await getTranslations('home');
  const portrait = c.about.portrait;
  if (portrait)
    return (
      <Morph name="portrait">
        <div className="a-me">
          <div className="turn">
            <SiteImage img={portrait} alt={t('portraitPlaceholder')} sizes="(max-width: 839px) 92vw, 44vw" priority={eager} />
          </div>
        </div>
      </Morph>
    );
  return (
    <div className="a-trio" aria-hidden="true">
      {c.hero.slides.slice(0, 3).map((s, i) => (
        <span key={i} className="m-shape">
          <SiteImage img={s.img} alt="" sizes="(max-width: 839px) 50vw, 26vw" quality={80} loading={eager ? 'eager' : 'lazy'} />
        </span>
      ))}
    </div>
  );
}

export async function AboutBlock({ c }: { c: SiteContent }) {
  const locale = await getLocale();
  const t = await getTranslations('home');
  return (
    <section className="m3-sec a-block" id="about">
      <Portrait c={c} />
      <div className="words">
        <h2 className="t-display-l em">{pick(c.about.title, locale)}</h2>
        <p className="t-lede muted">{pick(c.about.p1, locale)}</p>
        <Link className="m-btn tonal m m-state" href="/about" transitionTypes={THROUGH}>
          {t('aboutMore')}
          <SymArrowForward />
        </Link>
      </div>
    </section>
  );
}
