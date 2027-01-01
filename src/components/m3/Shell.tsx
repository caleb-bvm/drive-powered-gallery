'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { NAV_HREF, navKeyFor } from '@/components/site/nav';
import { BarGarland } from './christmas/Garland';
import {
  SymAdd,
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
import { Tip } from './Tip';

export interface ShellProps {
  gallery: { id: string; name: string; count: number } | null;
  contact: { whatsapp: string; email: string; instagram: string };
  /** The garland of the bar. */
  xmas?: boolean;
}

/** Kept in the browser: whether the rail is open. The script in RailFlag reads it before the first paint. */
const RAIL = 'm3-rail';
const FLAG = `(function(d){d.classList.add('js');var o;try{o=localStorage.getItem('${RAIL}')}catch(e){}if(o?o==='open':matchMedia('(min-width:1600px)').matches)d.dataset.rail='open'})(document.documentElement)`;

export function RailFlag({ locale }: { locale: string }) {
  // changing the language draws <html> again, without what the script had put on it
  useLayoutEffect(() => {
    const d = document.documentElement;
    d.classList.add('js');
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(RAIL);
    } catch {}
    if (kept ? kept === 'open' : window.matchMedia('(min-width:1600px)').matches) d.dataset.rail = 'open';
  }, [locale]);
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FLAG }} />;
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

/** Marks on <html>: data-scrolled once the page has moved, data-away while reading down (phones hide their bar then), data-close at the foot, which has every way to write. */
function useScrollMarks() {
  useEffect(() => {
    const d = document.documentElement;
    let last = window.scrollY;
    const on = () => {
      const y = Math.max(0, window.scrollY);
      d.toggleAttribute('data-scrolled', y > 4);
      const foot = document.querySelector('.f-foot')?.getBoundingClientRect().top ?? Infinity;
      d.toggleAttribute('data-close', foot < window.innerHeight - 120);
      if (Math.abs(y - last) < 8) return;
      const end = y + window.innerHeight > d.scrollHeight - 120;
      d.toggleAttribute('data-away', y > last && y > 120 && !end);
      last = y;
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
}

function Bar({ inGallery, xmas }: { inGallery: boolean; xmas?: boolean }) {
  const t = useTranslations('nav');
  const tm = useTranslations('m3');
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<Record<'id' | 'token' | 'slug' | 'coverage', string | undefined>>();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(document.documentElement.dataset.rail === 'open'), [locale]);
  // Dynamic routes (a gallery, a quote, a series, a coverage) need their params to change language
  const key = (['id', 'token', 'slug', 'coverage'] as const).find((k) => params[k]);
  const here = (key ? { pathname, params: { [key]: params[key] } } : pathname) as '/';

  const moving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toggle = () => {
    const now = !open;
    setOpen(now);
    // only then does the page move over, never while it loads
    const d = document.documentElement;
    d.toggleAttribute('data-rail-moving', true);
    clearTimeout(moving.current);
    moving.current = setTimeout(() => d.removeAttribute('data-rail-moving'), 800);
    if (now) d.dataset.rail = 'open';
    else delete d.dataset.rail;
    try {
      localStorage.setItem(RAIL, now ? 'open' : 'closed');
    } catch {}
  };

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

/** One place: its icon in a pill, and its name below it or beside it. */
function Place({ icon: Icon, on, label, short, dot }: { icon: (p: SymProps) => React.ReactElement; on: boolean; label: string; short?: string; dot?: boolean }) {
  return (
    <>
      <span className="pill m-state" aria-hidden="true">
        <Icon fill={on} />
        {dot && <i className="dot" />}
        <span className="beside">{label}</span>
        {/* tablets have room for one line */}
        <span className="brief">{short ?? label}</span>
      </span>
      <span className="below" aria-hidden="true">
        {short ?? label}
      </span>
      <span className="vh">{label}</span>
    </>
  );
}

function Write({ contact }: { contact: ShellProps['contact'] }) {
  const t = useTranslations('home');
  const tn = useTranslations('nav');
  const tm = useTranslations('m3');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);

  const ways = [
    { icon: <SymWhatsapp />, label: 'WhatsApp', href: contact.whatsapp, out: true },
    { icon: <SymMail />, label: t('email'), href: `mailto:${contact.email}`, out: false },
    { icon: <SymInstagram />, label: 'Instagram', href: `https://instagram.com/${contact.instagram}`, out: true },
  ];

  return (
    <div
      ref={box}
      className="m3-write"
      data-open={open || undefined}
      onKeyDown={(e) => {
        if (!open) {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          return setOpen(true);
        }
        const all = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
        const at = all.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
        if (to !== undefined) {
          e.preventDefault();
          all[(to + all.length) % all.length]?.focus();
        } else if (e.key === 'Escape') {
          setOpen(false);
          box.current?.querySelector('button')?.focus();
        } else if (e.key === 'Tab') setOpen(false);
      }}
    >
      {open && (
        <div className="ways" role="menu" aria-label={tn('contact')}>
          {ways.map((w, i) => (
            <a key={w.label} role="menuitem" tabIndex={-1} className="way m-state" style={{ '--i': ways.length - 1 - i, '--j': i } as React.CSSProperties} href={w.href} {...(w.out ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => setOpen(false)}>
              {w.icon}
              {w.label}
            </a>
          ))}
        </div>
      )}
      <button type="button" className="m-fab m-state" aria-haspopup="menu" aria-expanded={open} aria-label={open ? tm('writeClose') : tm('write')} onClick={() => setOpen((o) => !o)}>
        <span className="swap" aria-hidden="true">
          <SymWhatsapp />
          <SymAdd />
        </span>
        <span className="words" aria-hidden="true">
          {tm('write')}
        </span>
      </button>
    </div>
  );
}
