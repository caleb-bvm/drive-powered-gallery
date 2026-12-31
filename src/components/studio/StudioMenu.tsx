'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconArrow, IconDials, IconLeave, IconMail, IconPlus, IconTag } from '@/components/icons';
import { Flash } from '@/components/site/retro/Marks';

const P = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

const PAGES = [
  { href: '/studio', label: 'Albums', icon: <svg {...P}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg> },
  { href: '/studio/quotes', label: 'Quotes', icon: <svg {...P}><path d="M7 3.5h7.5L19 8v11.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" /><path d="M14 3.5V8.5h5M9 12.5h6M9 16h4" /></svg> },
  { href: '/studio/services', label: 'Services', icon: <svg {...P}><path d="M5 4.5h14M5 9.5h14M5 14.5h9M5 19.5h6" /><circle cx="18" cy="17.5" r="2.5" /></svg> },
  { href: '/studio/site', label: 'Site', icon: <svg {...P}><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9h17M8 13h8M8 16h5" /></svg> },
  { href: '/studio/categories', label: 'Categories', icon: <IconTag /> },
];

const isIn = (path: string, href: string) => (href === '/studio' ? path === href || path.startsWith('/studio/albums') : path.startsWith(href));

/** The Studio's way around: a labelled menu at the left, or a bar under the thumb on phones. */
export function StudioMenu({ email, logout }: { email: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const current = (href: string) => (isIn(path, href) ? true : undefined);
  const brand = (
    <Link className="brand" href="/studio" aria-label="Caleb's Gallery, Studio">
      <Flash />
      <b>Studio</b>
    </Link>
  );
  return (
    <>
      <header className="menu">
        {brand}
        <div className="makes">
          <Link className="pill solid" href="/studio/new">
            <IconPlus />
            New album
          </Link>
          <Link className="pill" href="/studio/quotes/new">
            <IconPlus />
            New quote
          </Link>
        </div>
        <nav aria-label="Studio">
          {PAGES.map((p) => (
            <Link key={p.href} className="mi" href={p.href} aria-current={current(p.href)}>
              {p.icon}
              {p.label}
            </Link>
          ))}
        </nav>
        <div className="foot">
          <Link className="mi" href="/studio/email" aria-current={current('/studio/email')}>
            <IconMail />
            Email
          </Link>
          <Link className="mi" href="/studio/settings" aria-current={current('/studio/settings')}>
            <IconDials />
            Settings
          </Link>
          <a className="mi" href="/" target="_blank" rel="noopener">
            <span className="out">
              <IconArrow />
            </span>
            View site
          </a>
          <form action={logout}>
            <button className="mi" type="submit" title={email}>
              <IconLeave />
              Sign out
            </button>
          </form>
        </div>
      </header>

      <header className="mtop">
        {brand}
        <div className="acts">
          <Link href="/studio/email" aria-label="Email">
            <IconMail />
          </Link>
          <Link href="/studio/settings" aria-label="Settings">
            <IconDials />
          </Link>
          <a href="/" target="_blank" rel="noopener" aria-label="View site">
            <span className="out">
              <IconArrow />
            </span>
          </a>
          <form action={logout}>
            <button type="submit" aria-label="Sign out">
              <IconLeave />
            </button>
          </form>
        </div>
      </header>
      <nav className="mbar" aria-label="Studio">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} aria-current={current(p.href)}>
            {p.icon}
            {p.label}
          </Link>
        ))}
        <Link className="make" href="/studio/new" aria-current={current('/studio/new')}>
          <IconPlus />
          New
        </Link>
      </nav>
    </>
  );
}
