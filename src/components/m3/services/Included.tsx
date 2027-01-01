import { getTranslations } from 'next-intl/server';
import { shapeVar, type ShapeId } from '../shape';
import { Note } from './Note';

const FIGURES = [
  { k: 'photos', tone: 'primary', shape: 'cookie9' },
  { k: 'days', tone: 'tertiary', shape: 'cookie7' },
  { k: 'deposit', tone: 'secondary', shape: 'pentagon' },
] as const satisfies { k: string; tone: string; shape: ShapeId }[];

/** What every coverage includes, as three figures, each in its shape. */
export async function Included() {
  const t = await getTranslations('services');
  return (
    <section className="m3-sec" aria-labelledby="incl-title">
      <div className="m3-head">
        <h2 className="t-display-m em" id="incl-title">
          {t('includesTitle')}
        </h2>
      </div>
      <ul className="c-figs">
        {FIGURES.map(({ k, tone, shape }) => {
          const n = t(`figures.${k}.n`);
          // "48 horas": the number large and its unit under it
          const [big, ...unit] = n.split(' ');
          return (
            <li key={k} className="m-card rise">
              <p className={`num ${tone}`} style={{ '--shape': shapeVar(shape) } as React.CSSProperties}>
                <b>{big}</b>
                {unit.length > 0 && <span className="t-title-m em"> {unit.join(' ')}</span>}
              </p>
              <p className="say t-lede">
                <b className="em">{t(`figures.${k}.b`)}</b> <span className="muted">{t(`figures.${k}.t`)}</span>
              </p>
              {t.has(`figures.${k}.note`) && <Note label={t('more', { name: `${n} ${t(`figures.${k}.b`)}` })} text={t(`figures.${k}.note`)} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
