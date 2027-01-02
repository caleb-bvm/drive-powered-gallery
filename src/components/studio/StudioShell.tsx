'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useTransition, type ReactElement } from 'react';
import { SymAccountCircle, SymCategory, SymLogout, SymMail, SymMenu, SymMenuOpen, SymMoreHoriz, SymOpenInNew, SymPhotoAlbum, SymPhotoLibrary, SymRequestQuote, SymSell, SymSettings, SymWeb, type SymProps } from '@/components/m3/icons';
import { Menu } from '@/components/m3/Menu';
import { FORWARD, THROUGH } from '@/components/m3/Page';
import { Place, Unfold, useRail, useScrollMarks } from '@/components/m3/Rail';
import { Sheet } from '@/components/m3/Sheet';
import { Tip } from '@/components/m3/Tip';
import { calm } from '@/components/m3/spring';

interface Where {
  href: string;
  label: string;
  icon: (p: SymProps) => ReactElement;
  /** On phones it waits under More. */
  more?: boolean;
  /** At the foot of the rail. */
  last?: boolean;
}

const PLACES: Where[] = [
  { href: '/studio', label: 'Albums', icon: SymPhotoLibrary },
  { href: '/studio/quotes', label: 'Quotes', icon: SymRequestQuote },
  { href: '/studio/services', label: 'Services', icon: SymSell },
  { href: '/studio/site', label: 'Site', icon: SymWeb },
  { href: '/studio/categories', label: 'Categories', icon: SymCategory, more: true },
  { href: '/studio/email', label: 'Email', icon: SymMail, more: true, last: true },
  { href: '/studio/settings', label: 'Settings', icon: SymSettings, more: true },
];
const MAKE = [
  { href: '/studio/new', label: 'New album', icon: <SymPhotoAlbum /> },
  { href: '/studio/quotes/new', label: 'New quote', icon: <SymRequestQuote /> },
];

const isIn = (path: string, href: string) => (href === '/studio' ? path === href || path.startsWith('/studio/albums') || path === '/studio/new' : path.startsWith(href));

/** What stays around every page of the Studio: the same bar, places and button as the site, with his own in them. */
export function StudioShell({ email, logout }: { email: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, toggle] = useRail('');
  const [more, setMore] = useState(false);
  const [leaving, start] = useTransition();
  useScrollMarks();
  // a photo that took its time comes in softly, instead of all at once
  useEffect(() => {
    const on = (e: Event) => {
      const img = e.target;
      if (img instanceof HTMLImageElement && !calm() && img.closest('.studio')) img.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'linear' });
    };
    document.addEventListener('load', on, true);
    return () => document.removeEventListener('load', on, true);
  }, []);
  const out = () => start(() => logout());
  const rest = PLACES.filter((p) => p.more);
  // on a phone the button to make things is only on the two lists that it adds to
  const list = path === '/studio' || path === '/studio/quotes';

  return (
    <>
      <a className="m3-skip m-btn m" href="#main">
        Skip to the page
      </a>
      <header className="m3-bar">
        <button type="button" className="m-icon m-state m3-burger" aria-label={open ? 'Close the menu' : 'Open the menu'} aria-expanded={open} data-tip="" onClick={toggle}>
          {open ? <SymMenuOpen /> : <SymMenu />}
          <Tip at="below">{open ? 'Close the menu' : 'Open the menu'}</Tip>
        </button>
        <Link className="m3-brand t-title-l em" href="/studio" transitionTypes={THROUGH}>
          Studio
        </Link>
        <a className="m-btn text m-state" href="/" target="_blank" rel="noopener">
          <SymOpenInNew />
          View site
        </a>
        <span className="s-wide">
          <Menu label="Your account" className="m-icon m-state" button={<SymAccountCircle />}>
            <span className="s-who">{email}</span>
            <button type="button" role="menuitem" className="m-state" disabled={leaving} onClick={out}>
              <SymLogout />
              Sign out
            </button>
          </Menu>
        </span>
      </header>

      <nav className="m3-nav" aria-label="Studio">
        <ul>
          {PLACES.map(({ href, label, icon, more, last }) => {
            const on = isIn(path, href);
            return (
              <li key={href} className={`${more ? 's-wide' : ''}${last ? ' last' : ''}`}>
                <Link className="m3-place" href={href} transitionTypes={THROUGH} aria-current={on ? 'page' : undefined}>
                  <Place icon={icon} on={on} label={label} />
                </Link>
              </li>
            );
          })}
          <li className="s-narrow">
            <button type="button" className="m3-place" aria-haspopup="dialog" aria-current={rest.some((p) => isIn(path, p.href)) ? 'page' : undefined} onClick={() => setMore(true)}>
              <Place icon={SymMoreHoriz} on={false} label="More" />
            </button>
          </li>
        </ul>
      </nav>

      <div data-list={list || undefined} className="s-make">
        <Unfold
          items={MAKE}
          item={(m, props) => (
            <Link key={m.href} {...props} href={m.href} transitionTypes={FORWARD}>
              {m.icon}
              {m.label}
            </Link>
          )}
          words="New"
          label="New album or quote"
          labelOpen="Close"
          menu="New"
          at={path}
        />
      </div>

      <Sheet open={more} onClose={() => setMore(false)} label="More places">
        <div className="m-list s-more">
          {rest.map(({ href, label, icon: Icon }) => (
            <Link key={href} className="m-item m-state" href={href} transitionTypes={THROUGH} aria-current={isIn(path, href) ? 'page' : undefined} onClick={() => setMore(false)}>
              <Icon fill={isIn(path, href)} />
              <b className="grow">{label}</b>
            </Link>
          ))}
          <button type="button" className="m-item m-state" disabled={leaving} onClick={out}>
            <SymLogout />
            <span className="grow">
              <b>Sign out</b>
              <small>{email}</small>
            </span>
          </button>
        </div>
      </Sheet>
    </>
  );
}
