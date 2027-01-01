'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { NAV_HREF, navKeyFor } from '@/components/site/nav';
import { BarGarland } from './christmas/Garland';
import {
  SymHome,
  SymInstagram,
  SymKey,
  SymMail,
  SymMenu,
  SymMenuOpen,
  SymPerson,
  SymPhotoAlbum,
  SymPhotoCamera,
  SymPhotoLibrary,
  SymWhatsapp,
  type SymProps,
} from './icons';
import { THROUGH } from './Page';
import { Place, Unfold, useRail, useScrollMarks } from './Rail';
import { Tip } from './Tip';

export interface ShellProps {
  gallery: { id: string; name: string; count: number } | null;
  contact: { whatsapp: string; email: string; instagram: string };
  /** The garland of the bar. */
  xmas?: boolean;
}

/**
 * What stays while the pages change: the bar with the name and the language, the
 * places of the site (a bar at the bottom on phones and tablets, a rail that
 * opens on wider screens) and the button to write to Caleb, which unfolds into the ways
 * to do it. A client's gallery has its own controls, so there only the bar stays.
 */
export function Shell({ gallery, contact, xmas }: ShellProps) {
  const pathname = usePathname();
  const inGallery = pathname === '/gallery/[id]';
  const tm = useTranslations('m3');
  useScrollMarks();
  return (
    <>
      <a className="m3-skip m-btn m" href="#main">
        {tm('skip')}
      </a>
      <Bar inGallery={inGallery} xmas={xmas} />
      {!inGallery && (
        <>
          <Places gallery={gallery} pathname={pathname} />
          {pathname !== '/quote/[token]' && <Write contact={contact} />}
        </>
      )}
    </>
  );
}

function Bar({ inGallery, xmas }: { inGallery: boolean; xmas?: boolean }) {
  const t = useTranslations('nav');
  const tm = useTranslations('m3');
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<Record<'id' | 'token' | 'slug' | 'coverage', string | undefined>>();
  const [open, toggle] = useRail(locale);
  // Dynamic routes (a gallery, a quote, a series, a coverage) need their params to change language
  const key = (['id', 'token', 'slug', 'coverage'] as const).find((k) => params[k]);
  const here = (key ? { pathname, params: { [key]: params[key] } } : pathname) as '/';

  return (
    <header className="m3-bar" data-bare={inGallery || undefined}>
      {!inGallery && (
        <button type="button" className="m-icon m-state m3-burger" aria-label={open ? tm('railClose') : tm('railOpen')} aria-expanded={open} data-tip="" onClick={toggle}>
          {open ? <SymMenuOpen /> : <SymMenu />}
          <Tip at="below">{open ? tm('railClose') : tm('railOpen')}</Tip>
        </button>
      )}
      <Link className="m3-brand t-title-l em" href="/" transitionTypes={THROUGH}>
        Caleb&apos;s Gallery
      </Link>
      {xmas && <BarGarland />}
      <div className="m-seg m3-lang" role="group" aria-label={t('language')}>
        {(['es', 'en'] as const).map((l) => (
          <Link key={l} href={here} locale={l} lang={l} scroll={false} aria-current={locale === l}>
            {l.toUpperCase()}
          </Link>
        ))}
      </div>
    </header>
  );
}

const PLACES: { k: 'home' | 'work' | 'services' | 'about'; icon: (p: SymProps) => React.ReactElement; label: string }[] = [
  { k: 'home', icon: SymHome, label: 'home' },
  { k: 'work', icon: SymPhotoLibrary, label: 'workShort' },
  { k: 'services', icon: SymPhotoCamera, label: 'services' },
  { k: 'about', icon: SymPerson, label: 'about' },
];

function Places({ gallery, pathname }: { gallery: ShellProps['gallery']; pathname: string }) {
  const t = useTranslations('nav');
  const current = navKeyFor(pathname);
  return (
    <nav className="m3-nav" aria-label={t('label')}>
      <ul>
        {PLACES.map(({ k, icon, label }) => (
          <li key={k}>
            <Link className="m3-place" href={NAV_HREF[k]} aria-current={current === k ? 'page' : undefined} transitionTypes={THROUGH}>
              <Place icon={icon} on={current === k} label={t(label)} />
            </Link>
          </li>
        ))}
        {/* whoever has a gallery open goes back to it; everyone else opens one here */}
        <li className="last">
          {gallery ? (
            <Link className="m3-place" href={{ pathname: '/gallery/[id]', params: { id: gallery.id } }} title={t('galleryHint', { name: gallery.name, count: gallery.count })} transitionTypes={THROUGH}>
              <Place icon={SymPhotoAlbum} on={false} label={t('gallery')} short={t('galleryShort')} dot />
            </Link>
          ) : (
            <Link className="m3-place" href="/access" aria-current={pathname === '/access' ? 'page' : undefined} transitionTypes={THROUGH}>
              <Place icon={SymKey} on={pathname === '/access'} label={t('key')} short={t('keyShort')} />
            </Link>
          )}
        </li>
      </ul>
    </nav>
  );
}

function Write({ contact }: { contact: ShellProps['contact'] }) {
  const t = useTranslations('home');
  const tn = useTranslations('nav');
  const tm = useTranslations('m3');
  const pathname = usePathname();
  const ways = [
    { icon: <SymWhatsapp />, label: 'WhatsApp', href: contact.whatsapp, out: true },
    { icon: <SymMail />, label: t('email'), href: `mailto:${contact.email}`, out: false },
    { icon: <SymInstagram />, label: 'Instagram', href: `https://instagram.com/${contact.instagram}`, out: true },
  ];
  return (
    <Unfold
      items={ways}
      item={(w, props) => (
        <a key={w.label} {...props} href={w.href} {...(w.out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {w.icon}
          {w.label}
        </a>
      )}
      icon={<SymWhatsapp />}
      words={tm('write')}
      label={tm('write')}
      labelOpen={tm('writeClose')}
      menu={tn('contact')}
      at={pathname}
    />
  );
}
