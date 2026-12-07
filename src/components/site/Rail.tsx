'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { IconGrid, IconHome, IconKey, IconMail, IconPerson, IconPhoto, IconTag } from '@/components/icons';
import { glideToSection, stopGlide, type Section } from './glide';
import { useTyping } from './useTyping';

/* `short` is the label under the icon in the phone dock. Home has no place in the dock: the title goes home. */
const ITEMS: { k: Section; icon: () => React.ReactElement; label: string; short: string; hint: string }[] = [
  { k: 'home', icon: IconHome, label: 'home', short: 'home', hint: 'homeHint' },
  { k: 'series', icon: IconGrid, label: 'work', short: 'workShort', hint: 'workHint' },
  { k: 'about', icon: IconPerson, label: 'about', short: 'about', hint: 'aboutHint' },
  { k: 'services', icon: IconTag, label: 'services', short: 'services', hint: 'servicesHint' },
  { k: 'contact', icon: IconMail, label: 'contact', short: 'contact', hint: 'contactHint' },
];

/** Section links on the home page glide; from other pages they go home with a #hash. */
export function useSectionLink() {
  const pathname = usePathname();
  const onHome = pathname === '/';
  return {
    onHome,
    href: (k: Section) => ({ pathname: '/' as const, hash: k === 'home' ? undefined : k }),
    onClick: (k: Section) => (e: React.MouseEvent) => {
      if (onHome) {
        e.preventDefault();
        glideToSection(k);
      }
    },
  };
}

export function Rail({ gallery }: { gallery: { name: string; count: number } | null }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { onHome, href, onClick } = useSectionLink();
  const [current, setCurrent] = useState<Section>('home');
  const typing = useTyping();

  const spy = useCallback(() => {
    if (!onHome) return;
    let k: Section = 'home';
    for (const [name, id] of [['series', 'series'], ['about', 'about'], ['services', 'services'], ['contact', 'contact']] as const) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top < window.innerHeight * 0.45) k = name;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) k = 'contact';
    setCurrent(k);
  }, [onHome]);

  useEffect(() => {
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    const stop = () => stopGlide();
    const evs = ['wheel', 'touchstart', 'keydown'] as const;
    evs.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => {
      window.removeEventListener('scroll', spy);
      evs.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [spy]);

  // Arriving on the home page from elsewhere with #series etc.: glide there
  useEffect(() => {
    if (!onHome) return;
    const h = window.location.hash.slice(1) as Section;
    if (h && ['series', 'about', 'services', 'contact'].includes(h)) {
      history.replaceState(null, '', window.location.pathname);
      setTimeout(() => glideToSection(h), 150);
    }
  }, [onHome]);

  // The client gallery has its own bar (GalleryView)
  if (pathname === '/gallery') return null;

  return (
    <nav className={`rail${typing ? ' away' : ''}`} aria-label={t('label')}>
      <div className="grp">
        {ITEMS.map(({ k, icon: Icon, label, short, hint }) => (
          <Link
            key={k}
            className={`ri${k === 'home' ? ' nodock' : ''}`}
            href={href(k)}
            aria-label={t(label)}
            aria-current={onHome && current === k}
            onClick={onClick(k)}
          >
            <span className="ic">
              <Icon />
            </span>
            <span className="rl" aria-hidden="true">
              {t(short)}
            </span>
            <span className="tip" aria-hidden="true">
              <b>{t(label)}</b>
              <small>{t(hint)}</small>
            </span>
          </Link>
        ))}
      </div>
      <div className="grp">
        {gallery && (
          <Link className="ri" href="/gallery" aria-label={t('gallery')}>
            <span className="ic">
              <IconPhoto />
            </span>
            <span className="rl" aria-hidden="true">
              {t('galleryShort')}
            </span>
            <span className="tip" aria-hidden="true">
              <b>{t('gallery')}</b>
              <small>{t('galleryHint', { name: gallery.name, count: gallery.count })}</small>
            </span>
          </Link>
        )}
        <Link className="ri key" href="/access" aria-label={t('key')} aria-current={pathname === '/access'}>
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
