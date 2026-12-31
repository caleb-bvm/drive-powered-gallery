import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { whatsappLink } from '@/lib/pricing';
import { IconArrow, IconInstagram, IconKey, IconMail, IconWhatsApp } from '@/components/icons';
import { Forest } from './retro/Christmas';
import { Horizon } from './retro/Marks';

/** The close of every public page: the invitation, every way to answer it, then the rest of the site. */
export async function SiteFooter({ plain }: { /** never dressed for Christmas: the galleries of clients */ plain?: boolean }) {
  const locale = await getLocale();
  const [c, t, th, tn, ts] = await Promise.all([
    getContent(),
    getTranslations('footer'),
    getTranslations('home'),
    getTranslations('nav'),
    getTranslations('services'),
  ]);
  const wa = whatsappLink(c.contact.phone, th('contactText'));
  const ig = c.contact.instagram.replace(/^@/, '');
  const ways = [
    { icon: <IconWhatsApp />, label: th('phone'), value: c.contact.phone, href: wa, out: true },
    { icon: <IconMail />, label: th('email'), value: c.contact.email, href: `mailto:${c.contact.email}`, out: false },
    { icon: <IconInstagram />, label: 'Instagram', value: `@${ig}`, href: `https://instagram.com/${ig}`, out: true },
  ];

  return (
    <footer className="sfoot gut" id="contact">
      <Horizon />
      {!plain && !c.xmasOff && <Forest />}
      <div className="fmain">
        <div className="fask">
          <h2>{pick(c.contact.heading, locale)}</h2>
          <p>{t('lede')}</p>
          <a className="pill solid" href={wa} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp />
            {th('contactCta')}
          </a>
        </div>
        <ul className="fways" style={{ '--mail': Math.max(c.contact.email.length, 18) } as React.CSSProperties}>
          {ways.map((w) => (
            <li key={w.label}>
              <a href={w.href} {...(w.out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span>
                  {w.icon}
                  <small>{w.label}</small>
                  <IconArrow />
                </span>
                <b>{w.value}</b>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="base">
        <Link className="home" href="/" aria-label={tn('home')}>
          <Image className="sig" src="/brand/bvm.png" alt={t('signature')} width={480} height={322} sizes="(max-width: 560px) 160px, 240px" />
        </Link>
        <Link className="pill key" href="/access">
          <IconKey />
          {tn('key')}
        </Link>
        <p>
          <span>{th('rights', { year: new Date().getFullYear() })}</span>
          <span>{c.contact.location}</span>
        </p>
        <nav aria-label={t('nav')}>
          <ul>
            <li>
              <Link href="/portfolio">{tn('work')}</Link>
            </li>
            <li>
              <Link href="/services">{tn('services')}</Link>
            </li>
            <li>
              <Link href="/about">{tn('about')}</Link>
            </li>
            <li>
              <Link href="/terms">{ts('terms')}</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
