import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { whatsappLink } from '@/lib/pricing';
import { SymArrowOutward, SymInstagram, SymKey, SymMail, SymWhatsapp } from '../icons';
import { Winter } from '../christmas/Winter';
import { THROUGH } from '../Page';

/** The close of every public page: the invitation in full colour, every way to answer it, and the rest of the site. */
export async function Footer() {
  const locale = await getLocale();
  const [c, t, th, tn, ts] = await Promise.all([getContent(), getTranslations('footer'), getTranslations('home'), getTranslations('nav'), getTranslations('services')]);
  const wa = whatsappLink(c.contact.phone, th('contactText'));
  const ig = c.contact.instagram.replace(/^@/, '');
  const ways = [
    { icon: <SymWhatsapp />, label: th('phone'), value: c.contact.phone, href: wa, out: true },
    { icon: <SymMail fill />, label: th('email'), value: c.contact.email, href: `mailto:${c.contact.email}`, out: false },
    { icon: <SymInstagram />, label: 'Instagram', value: `@${ig}`, href: `https://instagram.com/${ig}`, out: true },
  ];
  return (
    <footer className="f-foot" id="contact">
      <div className="m-card vivid f-ask">
        <i className="deco a" aria-hidden="true" />
        <i className="deco b" aria-hidden="true" />
        <div className="ask">
          <h2 className="t-display-l em">{pick(c.contact.heading, locale)}</h2>
          <p className="t-lede muted">{t('lede')}</p>
          <a className="m-btn l m-state" href={wa} target="_blank" rel="noopener noreferrer">
            <SymWhatsapp />
            {th('contactCta')}
          </a>
        </div>
        <ul className="m-list">
          {ways.map((w) => (
            <li key={w.label}>
              <a className="m-item m-state" href={w.href} {...(w.out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span className="dot">{w.icon}</span>
                <span className="grow">
                  <small>{w.label}</small>
                  <b className="t-title-m em">{w.value}</b>
                </span>
                <SymArrowOutward />
              </a>
            </li>
          ))}
        </ul>
      </div>
      {!c.xmasOff && <Winter />}
      <div className="f-base">
        <Link className="sig" href="/" aria-label={tn('home')} transitionTypes={THROUGH} />
        <nav aria-label={t('nav')}>
          <ul>
            <li>
              <Link className="m-btn text m-state" href="/portfolio" transitionTypes={THROUGH}>
                {tn('work')}
              </Link>
            </li>
            <li>
              <Link className="m-btn text m-state" href="/services" transitionTypes={THROUGH}>
                {tn('services')}
              </Link>
            </li>
            <li>
              <Link className="m-btn text m-state" href="/about" transitionTypes={THROUGH}>
                {tn('about')}
              </Link>
            </li>
            <li>
              <Link className="m-btn text m-state" href="/terms" transitionTypes={THROUGH}>
                {ts('terms')}
              </Link>
            </li>
          </ul>
        </nav>
        <Link className="m-btn tonal m-state" href="/access" transitionTypes={THROUGH}>
          <SymKey />
          {tn('key')}
        </Link>
        <p className="t-body-s muted">
          <span>{th('rights', { year: new Date().getFullYear() })}</span> <span>{c.contact.location}</span>
        </p>
      </div>
    </footer>
  );
}
