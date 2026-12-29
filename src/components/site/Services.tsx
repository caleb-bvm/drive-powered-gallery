import type { CSSProperties } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { DELIVERY_EN, DELIVERY_ES, SERVICE_GROUPS } from '@/lib/catalog-seed';
import { COVERAGES, coverageSlug, inSentence, type CoverageId } from '@/lib/coverage';
import { doorPhotos, type Img, type SiteContent } from '@/lib/content-types';
import { formatUsd, whatsappLink, type Lang } from '@/lib/pricing';
import { bi, splitLines, type Service, type ValueNote } from '@/lib/sales-types';
import { IconArrow, IconLeft, IconWhatsApp } from '@/components/icons';
import { InfoTip } from './InfoTip';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';
import { PhotoRows, ratioVar } from './PhotoRows';
import { Deal } from './retro/Deal';
import { Rolling } from './retro/Rolling';

type Props = {
  services: Service[];
  lang: Lang;
  phone: string;
  launchLabel: boolean;
  /** Off: no price is written, and the line of what each service is takes its place and its size (.noprices). */
  prices: boolean;
};

const groupName = (id: string, lang: Lang) => {
  const g = SERVICE_GROUPS.find((x) => x.id === id);
  return g ? (lang === 'en' ? g.en : g.es) : id;
};

const cheapest = (list: Service[]) => list.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));

/** Letters in the longest line of a name set on one line, or two when it is long. The CSS sizes the title with it. */
function lineLength(name: string) {
  const words = name.split(' ');
  if (name.length <= 9 || words.length < 2) return name.length;
  return Math.min(...words.slice(1).map((_, i) => Math.max(words.slice(0, i + 1).join(' ').length, words.slice(i + 1).join(' ').length)));
}
const fitVar = (...names: string[]) => ({ '--fit': Math.max(...names.map(lineLength)) }) as CSSProperties;

/** The main coverages that have services, in their fixed order. */
const coverages = (services: Service[]) =>
  COVERAGES.map((c) => ({
    id: c.id,
    list: services.filter((s) => s.group === c.id),
  })).filter((x) => x.list.length);

const coverageHref = (id: CoverageId) => ({
  pathname: '/services/[coverage]' as const,
  params: { coverage: coverageSlug(id) },
});

/** One line under a coverage: its hours when every package has coverage hours ("3, 5 u 8 horas"), else a written line. */
async function coverageLine(id: CoverageId, list: Service[], lang: Lang) {
  const t = await getTranslations('services');
  const hours = list.map((s) => s.work.coverageHours);
  if (hours.every((h) => h > 0)) {
    const uniq = [...new Set(hours)].sort((a, b) => a - b).map(String);
    return t('hoursLine', {
      hours: new Intl.ListFormat(lang, { type: 'disjunction' }).format(uniq),
    });
  }
  return t.has(`lines.${id}`) ? t(`lines.${id}`) : new Intl.ListFormat(lang, { type: 'disjunction' }).format(list.map((s) => bi(s.nameEs, s.nameEn, lang)));
}

/** What a package includes, without the two delivery lines every coverage shares (they sit in the figures band). */
const ownLines = (s: Service, lang: Lang) => {
  const shared = new Set(splitLines(lang === 'en' ? DELIVERY_EN : DELIVERY_ES));
  return splitLines(bi(s.includesEs, s.includesEn, lang)).filter((l) => !shared.has(l));
};

async function Price({ s }: { s: Service }) {
  const t = await getTranslations('services');
  const tu = await getTranslations('units');
  const unit = tu(s.unit);
  return (
    <span className="money big">
      {s.priceMode === 'from' && `${t('from', { price: '' }).trim()} `}
      <Rolling amount={formatUsd(s.priceCents)} />
      {unit && <i> {unit}</i>}
    </span>
  );
}

/* ---------------------------------------------------------------- main page */

/** The main page: the coverages as large rows, the rest in one line. */
export async function ServicesSummary({ services, lang, phone, launchLabel, prices }: Props) {
  const list = coverages(services);
  if (!list.length) return null;
  const t = await getTranslations('services');
  const rows = await Promise.all(
    list.map(async (c) => ({
      ...c,
      line: await coverageLine(c.id, c.list, lang),
      from: cheapest(c.list),
    })),
  );
  return (
    <section className={`sec gut svsum${prices ? '' : ' noprices'}`} id="services">
      <div className="svlead">
        <h2>{t(prices ? 'title' : 'titlePlain')}</h2>
      </div>
      <ul className="covrows">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={coverageHref(r.id)}>
              <h3>{groupName(r.id, lang)}</h3>
              {prices && (
                <span className="from">
                  {t('from', { price: '' }).trim()}
                  <span className="money">{formatUsd(r.from.priceCents)}</span>
                </span>
              )}
              <span className="ar">
                <IconArrow />
              </span>
              <span className="line">
                {r.line}
                {launchLabel && prices && <em className="launch">{t('launch')}</em>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="svacts">
        <a className="pill solid" href={whatsappLink(phone, t('ctaText'))} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp />
          {t('cta')}
        </a>
        <Link className="pill" href="/services">
          {t(prices ? 'seePackages' : 'seePackagesPlain')}
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ shared pieces */

/** What every coverage includes, as three figures. */
export async function Included() {
  const t = await getTranslations('services');
  return (
    <section className="block" aria-labelledby="incl-title">
      <h2 id="incl-title">{t('includesTitle')}</h2>
      <div className="incl">
        {(['photos', 'days', 'deposit'] as const).map((k) => (
          <div key={k}>
            <span className="money">{t(`figures.${k}.n`)}</span>
            <p>
              <b>{t(`figures.${k}.b`)}</b> {t(`figures.${k}.t`)}
              {t.has(`figures.${k}.note`) && (
                <InfoTip label={t('more', { name: `${t(`figures.${k}.n`)} ${t(`figures.${k}.b`)}` })} text={t(`figures.${k}.note`)} />
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- /services */

/** /services: a door to each coverage, then what all of them include. The footer closes with the way to ask. */
export async function ServicesIndex({ content, services, lang, launchLabel }: Omit<Props, 'phone' | 'prices'> & { content: SiteContent }) {
  const prices = !content.servicesOff?.prices;
  const t = await getTranslations('services');
  const list = await Promise.all(
    coverages(services).map(async (c) => ({
      ...c,
      line: await coverageLine(c.id, c.list, lang),
      from: cheapest(c.list),
    })),
  );
  const photos = doorPhotos(content, list.map((c) => c.id));
  // beside photos, a service without one has its name on a black poster in the photo's place
  const mixed = Object.keys(photos).length > 0;
  return (
    <div className={`svpage gut view-in${prices ? '' : ' noprices'}`}>
      <header className="svhero">
        <h1>{t(prices ? 'title' : 'titlePlain')}</h1>
      </header>
      <ul className="doors" style={fitVar(...list.map((c) => groupName(c.id, lang)))}>
        {list.map((c) => {
          const name = groupName(c.id, lang);
          const photo = photos[c.id];
          return (
            <li key={c.id} className={photo ? undefined : mixed ? 'poster' : 'plain'} style={mixed && !photo ? ({ '--word': Math.max(...name.split(' ').map((w) => w.length)) } as CSSProperties) : undefined}>
              <Link href={coverageHref(c.id)}>
                {photo && (
                  <Develop className="frame">
                    <SiteImage img={photo} alt="" sizes="(max-width: 860px) 100vw, 30vw" quality={80} />
                  </Develop>
                )}
                <h2>{name}</h2>
                <div className="offer">
                  <p className="line">
                    {c.line}
                    {launchLabel && prices && <em className="launch">{t('launch')}</em>}
                  </p>
                  {prices && (
                    <p className="from">
                      {t('from', { price: '' }).trim()} <span className="money">{formatUsd(c.from.priceCents)}</span>
                    </p>
                  )}
                </div>
                <span className="pill sm">
                  {t('packages')}
                  <IconArrow />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Included />
    </div>
  );
}

/* ------------------------------------------------------ /services/[coverage] */

/** One coverage: its packages side by side, its photos when there are any, what it includes and how I work. */
export async function CoverageDetail({ id, photos: { cover: wide, more }, services, notes, lang, phone, launchLabel, prices }: Props & { id: CoverageId; photos: { cover?: Img; more: Img[] }; notes: ValueNote[] }) {
  const t = await getTranslations('services');
  const list = services.filter((s) => s.group === id);
  const name = groupName(id, lang);
  const line = await coverageLine(id, list, lang);
  // the notes these packages carry, in the order they are kept in the Studio.
  // Travel is quoted privately, so its note only goes on quotes
  const used = new Set(list.flatMap((s) => s.noteIds));
  const how = notes.filter((n) => used.has(n.id) && n.id !== 'traslado');
  const others = await Promise.all(
    coverages(services)
      .filter((c) => c.id !== id)
      .map(async (c) => ({ ...c, line: await coverageLine(c.id, c.list, lang) })),
  );

  return (
    <div className={`svpage cov view-in${prices ? '' : ' noprices'}`}>
      <header className={`covhero gut${wide ? '' : ' plain'}`}>
        <div className="covname" style={fitVar(name)}>
          <Link className="pill sm" href="/services">
            <IconLeft />
            {t('allServices')}
          </Link>
          <h1>{name}</h1>
          <div className="offer">
            {prices && (
              <p className="from">
                {t('from', { price: '' }).trim()} <span className="money">{formatUsd(cheapest(list).priceCents)}</span>
              </p>
            )}
            <p className="line">
              {line}
              {launchLabel && prices && <em className="launch">{t('launch')}</em>}
            </p>
          </div>
        </div>
        {wide && (
          <Develop className="frame wide">
            <SiteImage img={wide} alt={t('photoAlt', { group: name, n: 1 })} sizes="(max-width: 860px) 100vw, 60vw" quality={82} priority />
          </Develop>
        )}
      </header>

      <section className="gut tiersec" aria-labelledby="tiers-title">
        <h2 id="tiers-title" className="sr">
          {t('packages')}
        </h2>
        <div className={`tiers n${list.length}`}>
          {list.map((s, i) => {
            const pkg = bi(s.nameEs, s.nameEn, lang);
            const [lead, ...rest] = ownLines(s, lang);
            return (
              <Deal key={s.id} n={i}>
                <h3>{pkg}</h3>
                {prices && <Price s={s} />}
                {lead && <p className="lead">{lead}</p>}
                {rest.length > 0 && (
                  <ul>
                    {rest.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                )}
                <a className="pill sm" href={whatsappLink(phone, t('askText', { name: pkg, group: inSentence(name) }))} target="_blank" rel="noopener noreferrer">
                  {t('ask', { name: pkg })}
                  <IconArrow />
                </a>
              </Deal>
            );
          })}
        </div>
      </section>

      {more.length > 0 && (
        <section className="gut covphotos" aria-label={name}>
          <PhotoRows photos={more}>
            {(img, i, sizes) => (
              <div key={img.src + i} style={ratioVar(img)}>
                <Develop className="frame">
                  <SiteImage img={img} alt={t('photoAlt', { group: name, n: i + 2 })} sizes={sizes} quality={80} />
                </Develop>
              </div>
            )}
          </PhotoRows>
        </section>
      )}

      <div className="gut">
        <Included />

        {how.length > 0 && (
          <section className="block how" aria-labelledby="how-title">
            <h2 id="how-title">{t('howTitle')}</h2>
            <dl>
              {how.map((n) => (
                <div key={n.id}>
                  <dt>{bi(n.titleEs, n.titleEn, lang)}</dt>
                  <dd>{bi(n.textEs, n.textEn, lang)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {others.length > 0 && (
          <nav className="block others" aria-labelledby="others-title">
            <h2 id="others-title">{t('otherCoverages')}</h2>
            <ul>
              {others.map((c) => (
                <li key={c.id}>
                  <Link href={coverageHref(c.id)}>
                    <h3>{groupName(c.id, lang)}</h3>
                    {prices ? (
                      <span className="from">
                        {t('from', { price: '' }).trim()} <span className="money">{formatUsd(cheapest(c.list).priceCents)}</span>
                      </span>
                    ) : (
                      <span className="line">{c.line}</span>
                    )}
                    <span className="ar">
                      <IconArrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
