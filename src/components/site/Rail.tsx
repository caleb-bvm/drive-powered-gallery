'use client';

import { useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { IconGrid, IconHome, IconKey, IconMail, IconPerson, IconPhoto, IconTag } from '@/components/icons';
import { glideToSection, stopGlide } from './glide';
import { NAV_HREF, navKeyFor, type NavKey } from './nav';
import { useTyping } from './useTyping';

/* `short` is the label under the icon in the phone dock. Home has no place in the dock: the title goes home. */
const ITEMS: {
  k: NavKey;
  icon: () => React.ReactElement;
  label: string;
  short: string;
  hint: string;
}[] = [
  { k: 'home', icon: IconHome, label: 'home', short: 'home', hint: 'homeHint' },
  {
    k: 'work',
    icon: IconGrid,
    label: 'work',
    short: 'workShort',
    hint: 'workHint',
  },
  {
    k: 'services',
    icon: IconTag,
    label: 'services',
    short: 'services',
    hint: 'servicesHint',
  },
  {
    k: 'about',
    icon: IconPerson,
    label: 'about',
    short: 'about',
    hint: 'aboutHint',
  },
  {
    k: 'contact',
    icon: IconMail,
    label: 'contact',
    short: 'contact',
    hint: 'contactHint',
  },
];

/** Pages are plain links; contact (a plain #contact anchor) glides down to the footer that ends every page. */
export function useNavLink() {
  const pathname = usePathname();
  const locale = useLocale();
  return {
    current: navKeyFor(pathname),
    onClick: (k: NavKey) => (e: React.MouseEvent) => {
      if (k === 'contact') {
        e.preventDefault();
        // pages without the footer (the key screen, a quote) send contact to the main page's
        if (document.getElementById('contact')) glideToSection('contact');
        else window.location.assign(`${locale === 'en' ? '/en' : '/'}#contact`);
      } else if (k === 'home' && pathname === '/') {
        e.preventDefault();
        glideToSection('home');
      }
    },
  };
}

export function Rail({ prices, gallery }: { /** the site shows its prices */ prices: boolean; gallery: { id: string; name: string; count: number; glyph: string | null } | null }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const nav = useNavLink();
  const typing = useTyping();

  useEffect(() => {
    const stop = () => stopGlide();
    const evs = ['wheel', 'touchstart', 'keydown'] as const;
    evs.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, stop));
  }, []);

  // The client gallery has its own bar (GalleryView)
  if (pathname === '/gallery/[id]') return null;

  return (
    <nav className={`rail${typing ? ' away' : ''}`} aria-label={t('label')}>
      <div className="grp">
        {ITEMS.map(({ k, icon: Icon, label, short, hint }) => {
          const inner = (
            <>
              <span className="ic">
                <Icon />
              </span>
              <span className="rl" aria-hidden="true">
                {t(short)}
              </span>
              <span className="tip" aria-hidden="true">
                <b>{t(label)}</b>
                <small>{t(k === 'services' && !prices ? 'servicesHintPlain' : hint)}</small>
              </span>
            </>
          );
          return k === 'contact' ? (
            <a key={k} className="ri" href="#contact" aria-label={t(label)} onClick={nav.onClick(k)}>
              {inner}
            </a>
          ) : (
            <Link
              key={k}
              className={`ri${k === 'home' ? ' nodock' : ''}`}
              href={NAV_HREF[k]}
              aria-label={t(label)}
              aria-current={nav.current === k ? 'page' : undefined}
              onClick={nav.onClick(k)}
            >
              {inner}
            </Link>
          );
        })}
      </div>
      <div className="grp">
        {gallery && (
          <Link className="ri" href={{ pathname: '/gallery/[id]', params: { id: gallery.id } }} aria-label={t('gallery')}>
            {/* the drawing of its tab and its shortcut, in the colour of the rail; made by iconGlyph */}
            {gallery.glyph ? (
              <span className="ic" dangerouslySetInnerHTML={{ __html: gallery.glyph }} />
            ) : (
              <span className="ic">
                <IconPhoto />
              </span>
            )}
            <span className="rl" aria-hidden="true">
              {t('galleryShort')}
            </span>
            <span className="tip" aria-hidden="true">
              <b>{t('gallery')}</b>
              <small>{t('galleryHint', { name: gallery.name, count: gallery.count })}</small>
            </span>
          </Link>
        )}
        <Link className="ri key" href="/access" aria-label={t('key')} aria-current={pathname === '/access' ? 'page' : undefined}>
          <span className="ic">
            <IconKey />
          </span>
          <span className="rl" aria-hidden="true">
            {t('keyShort')}
          </span>
          <span className="tip" aria-hidden="true">
            <b>{t('key')}</b>
            <small>{t('keyHint')}</small>
          </span>
        </Link>
      </div>
    </nav>
  );
}
