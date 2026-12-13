import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { pick, type SiteContent } from '@/lib/content-types';
import { PORTRAIT } from '@/lib/photos';
import { coverScale } from '@/lib/site-images';
import { whatsappLink } from '@/lib/pricing';
import { IconArrow, IconWhatsApp } from '@/components/icons';
import { SiteImage } from './SiteImage';

/**
 * Who is behind the camera, on white paper. On the main page it is a short
 * introduction that links to /sobre-mi; there it runs whole.
 */
export async function About({ c, full }: { c: SiteContent; full?: boolean }) {
  const locale = await getLocale();
  const t = await getTranslations('home');
  const ts = await getTranslations('services');
  const p = (b: Parameters<typeof pick>[0]) => pick(b, locale);
  const portrait = PORTRAIT ?? c.about.portrait;
  const Title = full ? 'h1' : 'h2';
  const k = portrait ? coverScale(portrait, 4 / 5) : 1;

  return (
    <section className={`about sec gut${full ? ' aboutpage' : ''}`} id="about">
      <div className={`in${portrait ? '' : ' solo'}`}>
        {portrait && (
          <figure className="me">
            <SiteImage
              img={portrait}
              alt={t('portraitPlaceholder')}
              sizes={`(max-width: 860px) ${Math.round(420 * k)}px, ${Math.round(42 * k)}vw`}
              priority={full}
            />
          </figure>
        )}
        <div>
          <Title>{p(c.about.title)}</Title>
          <p>{p(c.about.p1)}</p>
          {full && p(c.about.p2) && <p>{p(c.about.p2)}</p>}
          {full ? (
            <a className="pill solid acta" href={whatsappLink(c.contact.phone, ts('ctaText'))} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp />
              {ts('cta')}
            </a>
          ) : (
            <Link className="pill acta" href="/about">
              {t('aboutMore')}
              <IconArrow />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
