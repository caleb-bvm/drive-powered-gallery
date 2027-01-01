import type { ReactNode } from 'react';
import { formatHours, partLabel, sumHours, type HoursPart } from '@/lib/pricing';
import { Card } from './form';

/** Amounts one under the other: what each is, and how much. */
export const Sums = ({ rows }: { rows: [name: ReactNode, value: ReactNode][] }) => (
  <dl className="sa-sums">
    {rows.map(([name, value], i) => (
      <div key={i}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/** What only Caleb sees: the hours of a job part by part, each with a bar as long as its share, and what they are worth. */
export function HoursCard({ parts, empty, rows, children }: { parts: HoursPart[]; /** said when there are no hours */ empty: string; rows: [ReactNode, ReactNode][]; children?: ReactNode }) {
  const hours = sumHours(parts);
  const most = Math.max(...parts.map((p) => p.hours));
  return (
    <Card tone="high" title="Only you see this">
      {parts.length ? (
        <>
          <ul className="sa-hours">
            {parts.map((p) => (
              <li key={p.key}>
                <span>{partLabel(p, 'en')}</span>
                <b>{formatHours(p.hours, 'en')} h</b>
                <i style={{ inlineSize: `${(p.hours / most) * 100}%` }} />
              </li>
            ))}
          </ul>
          <Sums rows={[[<b key="h">Hours of work</b>, <b key="n">{formatHours(hours, 'en')} h</b>], ...rows]} />
        </>
      ) : (
        <p className="t-body-m muted">{empty}</p>
      )}
      {children}
    </Card>
  );
}
