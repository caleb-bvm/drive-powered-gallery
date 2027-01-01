import { getTranslations } from 'next-intl/server';
import type { SiteContent } from '@/lib/content-types';
import { whatsappLink } from '@/lib/pricing';
import { SymInstagram, SymKeyboardArrowDown, SymMail, SymWhatsapp } from '../icons';
import { Menu } from '../Menu';
import './ask.css';

/** How to ask: WhatsApp at once, and email or Instagram one step away. `about` names what the email is for. */
export async function Ask({ contact, text, about, label }: { contact: SiteContent['contact']; /** What the message says. */ text: string; about?: string; label: string }) {
  const [t, th] = await Promise.all([getTranslations('m3.services'), getTranslations('home')]);
  const mail = `mailto:${contact.email}?${about ? `subject=${encodeURIComponent(t('mailSubject', { name: about }))}&` : ''}body=${encodeURIComponent(text)}`;
  return (
    <div className="m-split">
      <a className="m-btn m m-state" href={whatsappLink(contact.phone, text)} target="_blank" rel="noopener noreferrer">
        <SymWhatsapp />
        {label}
      </a>
      <Menu label={t('otherWays')} className="m-btn m m-more m-state" button={<SymKeyboardArrowDown />}>
        <a role="menuitem" tabIndex={-1} className="m-state" href={mail}>
          <SymMail />
          {th('email')}
        </a>
        <a role="menuitem" tabIndex={-1} className="m-state" href={`https://instagram.com/${contact.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer">
          <SymInstagram />
          Instagram
        </a>
      </Menu>
    </div>
  );
}
