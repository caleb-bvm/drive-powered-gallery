import Link from 'next/link';
import { SymCalculate, SymRoute, SymSell, SymStickyNote2 } from '@/components/m3/icons';
import { Tabs } from './Tabs';

const TABS = [
  { href: '/studio/services', label: 'Services', icon: SymSell },
  { href: '/studio/services/notes', label: '“Why” notes', icon: SymStickyNote2 },
  { href: '/studio/services/costs', label: 'Cost basis', icon: SymCalculate },
  { href: '/studio/services/travel', label: 'Travel', icon: SymRoute },
];

export function SalesTabs({ current }: { current: string }) {
  return (
    <Tabs label="Services sections" current={current}>
      {TABS.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="s-tab m-state" aria-current={current === href ? 'page' : undefined}>
          <Icon fill={current === href} />
          {label}
        </Link>
      ))}
    </Tabs>
  );
}
