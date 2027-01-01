'use client';

import { useLayoutEffect, useRef } from 'react';
import { Link } from '@/i18n/navigation';
import { coverageSlug, type CoverageId } from '@/lib/coverage';
import { THROUGH } from '../Page';
import { SIGNATURE } from '../signature';

/** From one service to another without going back to the list. Where they don't all fit, the row scrolls and starts on the one being read. */
export function Hop({ items, at, label }: { items: { id: CoverageId; name: string }[]; at: CoverageId; label: string }) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [at]);
  return (
    <nav className="c-hop" ref={nav} aria-label={label}>
      <div className="m-seg m">
        {items.map(({ id, name }) => {
          const { icon: Icon } = SIGNATURE[id];
          return (
            <Link key={id} className="m-state" href={{ pathname: '/services/[coverage]', params: { coverage: coverageSlug(id) } }} aria-current={id === at ? 'page' : undefined} transitionTypes={THROUGH}>
              <Icon fill={id === at} />
              {name}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
