import { getTranslations } from 'next-intl/server';
import type { Lang } from '@/lib/pricing';
import { bi, type ValueNote } from '@/lib/sales-types';
import { SymAllInclusive, SymCloudDownload, SymLock, SymPhotoCamera, SymSchedule, SymTune, SymVisibility } from '../icons';

/** The notes that come with the catalogue have their icon; one written later in the Studio gets the camera. */
const ICONS: Record<string, typeof SymTune> = {
  'sin-limite': SymAllInclusive,
  'a-mano': SymTune,
  'lo-que-no-ves': SymVisibility,
  respaldo: SymCloudDownload,
  entrega: SymSchedule,
  galeria: SymLock,
};

export async function How({ notes, lang }: { notes: ValueNote[]; lang: Lang }) {
  const t = await getTranslations('services');
  return (
    <section className="m3-sec c-how" aria-labelledby="how-title">
      <h2 className="t-display-m em" id="how-title">
        {t('howTitle')}
      </h2>
      <ul className="m-list">
        {notes.map((n) => {
          const Icon = ICONS[n.id] ?? SymPhotoCamera;
          return (
            <li key={n.id} className="m-item">
              <span className="dot" aria-hidden="true">
                <Icon />
              </span>
              <div className="grow">
                <h3 className="t-title-l em">{bi(n.titleEs, n.titleEn, lang)}</h3>
                <p className="t-body-l muted">{bi(n.textEs, n.textEn, lang)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
