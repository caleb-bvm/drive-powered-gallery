import Link from 'next/link';

const TABS = [
  { href: '/studio/services', label: 'Services' },
  { href: '/studio/services/notes', label: '“Why” notes' },
  { href: '/studio/services/costs', label: 'Cost basis' },
  { href: '/studio/services/travel', label: 'Travel' },
];

export function SalesTabs({ current }: { current: string }) {
  return (
    <nav className="tabs" aria-label="Services sections">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`tab lamp${current === t.href ? ' on' : ''}`} aria-current={current === t.href ? 'page' : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
