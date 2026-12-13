import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { pick } from '@/lib/content-types';
import { whatsappLink } from '@/lib/pricing';
import { IconKey, IconWhatsApp } from '@/components/icons';

/** The close of every public page: the question, one answer (WhatsApp), then the colophon. */
export async function SiteFooter() {
  const locale = await getLocale();
  const [c, t, th, tn] = await Promise.all([getContent(), getTranslations('footer'), getTranslations('home'), getTranslations('nav')]);
  const phoneDigits = c.contact.phone.replace(/[^\d]/g, '');
  const ig = c.contact.instagram.replace(/^@/, '');

  return (
    <footer className="sfoot gut" id="contact">
      <h2>{pick(c.contact.heading, locale)}</h2>
      <div className="reply">
        <p>{t('lede')}</p>
        <a className="pill solid wa" href={whatsappLink(c.contact.phone, th('contactText'))} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp />
          {th('contactCta')}
        </a>
      </div>
      <dl className="colo">
        <div>
          <dt>{th('email')}</dt>
          <dd>
            <a href={`mailto:${c.contact.email}`}>{c.contact.email}</a>
          </dd>
        </div>
        <div>
          <dt>{th('phone')}</dt>
          <dd>
            <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer">
              {c.contact.phone}
            </a>
          </dd>
        </div>
        <div>
          <dt>Instagram</dt>
          <dd>
            <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer">
              @{ig}
            </a>
          </dd>
        </div>
        <div>
          <dt>{th('basedIn')}</dt>
          <dd>{c.contact.location}</dd>
        </div>
      </dl>
      <div className="base">
        <Image className="sig" src="/brand/bvm.png" alt={t('signature')} width={480} height={322} sizes="96px" />
        <nav aria-label={t('nav')}>
          <Link href="/work">{tn('work')}</Link>
          <Link href="/services">{tn('services')}</Link>
          <Link href="/about">{tn('about')}</Link>
          <Link href="/terms">{(await getTranslations('services'))('terms')}</Link>
          <Link className="key" href="/access">
            <IconKey />
            {tn('key')}
          </Link>
        </nav>
        <p>{th('rights', { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
