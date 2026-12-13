import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { DELIVERY_EN, DELIVERY_ES, SERVICE_GROUPS, TRAVEL_ZONES } from '@/lib/catalog-seed';
import { COVERAGES, coverageSlug, inSentence, isCoverage, type CoverageId } from '@/lib/coverage';
import { COVERAGE_PHOTOS } from '@/lib/photos';
import { formatUsd, whatsappLink, type Lang } from '@/lib/pricing';
import { bi, splitLines, type Service, type ValueNote } from '@/lib/sales-types';
import { IconArrow, IconWhatsApp } from '@/components/icons';
import { SiteImage } from './SiteImage';
import { Develop } from './Develop';

type Props = {
  services: Service[];
  lang: Lang;
  phone: string;
  launchLabel: boolean;
};

const groupName = (id: string, lang: Lang) => {
  const g = SERVICE_GROUPS.find((x) => x.id === id);
  return g ? (lang === 'en' ? g.en : g.es) : id;
};

const cheapest = (list: Service[]) => list.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));

/** The main coverages that have services, in their fixed order. */
const coverages = (services: Service[]) =>
  COVERAGES.map((c) => ({
    id: c.id,
    list: services.filter((s) => s.group === c.id),
  })).filter((x) => x.list.length);

/** Everything else (social media content, add-ons, prints, other), grouped. */
const addons = (services: Service[]) =>
  SERVICE_GROUPS.filter((g) => !isCoverage(g.id))
    .map((g) => ({ g, list: services.filter((s) => s.group === g.id) }))
    .filter((x) => x.list.length);

const coverageHref = (id: CoverageId, lang: Lang) => ({
  pathname: '/services/[coverage]' as const,
  params: { coverage: coverageSlug(id, lang) },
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

async function Price({ s, big }: { s: Service; big?: boolean }) {
  const t = await getTranslations('services');
  const tu = await getTranslations('units');
  const unit = tu(s.unit);
  const amount = formatUsd(s.priceCents);
  return (
    <span className={big ? 'money big' : 'num'}>
      {s.priceMode === 'from' ? t('from', { price: amount }) : amount}
      {unit && <i> {unit}</i>}
    </span>
  );
}

/* ---------------------------------------------------------------- main page */

/** The main page: the coverages as large rows, the rest in one line. */
export async function ServicesSummary({ services, lang, phone, launchLabel }: Props) {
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
    <section className="sec gut svsum" id="services">
      <div className="svlead">
        <h2>{t('title')}</h2>
        <p>{t('lede')}</p>
      </div>
      <div>
        <ul className="covrows">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={coverageHref(r.id, lang)}>
                <h3>{groupName(r.id, lang)}</h3>
                <span className="from">
                  {t('from', { price: '' }).trim()}
                  <span className="money">{formatUsd(r.from.priceCents)}</span>
                </span>
                <span className="ar">
                  <IconArrow />
                </span>
                <span className="line">
                  {r.line}
                  {launchLabel && <em className="launch">{t('launch')}</em>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {addons(services).length > 0 && (
          <p className="also">
            {t('alsoText')} <Link href={{ pathname: '/services', hash: 'addons' }}>{t('alsoLink')}</Link>
          </p>
        )}
        <div className="svacts">
          <a className="pill solid" href={whatsappLink(phone, t('ctaText'))} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp />
            {t('cta')}
          </a>
          <Link className="pill" href="/services">
            {t('seePackages')}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ shared pieces */

/** What every coverage includes, as four figures. Portraits travel free only within La Paz. */
export async function Included({ local }: { local?: boolean }) {
  const t = await getTranslations('services');
  return (
    <section className="incl" aria-label={t('includesTitle')}>
      {(['photos', 'days', local ? 'travelLocal' : 'travel', 'deposit'] as const).map((k) => (
        <div key={k}>
          <span className="money">{t(`figures.${k}.n`)}</span>
          <p>
            <b>{t(`figures.${k}.b`)}</b> {t(`figures.${k}.t`)}
          </p>
        </div>
      ))}
    </section>
  );
}

/** Travel for on-location portraits, by zone from San Pedro Masahuat. */
async function Travel({ lang }: { lang: Lang }) {
  const t = await getTranslations('services');
  return (
    <section className="gut travel" aria-labelledby="travel-title">
      <div>
        <h2 id="travel-title">{t('travelTitle')}</h2>
        <p>{t('travelLede')}</p>
      </div>
      <ul>
        {TRAVEL_ZONES.map((z) => (
          <li key={z.es}>
            <span>{z[lang]}</span>
            <span className="num">{z.cents ? `+${formatUsd(z.cents)}` : t('travelFree')}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Addons({ services, lang }: { services: Service[]; lang: Lang }) {
  const groups = addons(services);
  if (!groups.length) return null;
  const t = await getTranslations('services');
  return (
    <section className="addons" id="addons" aria-labelledby="addons-title">
      <h2 id="addons-title">{t('addonsTitle')}</h2>
      <p>{t('addonsLede')}</p>
      <div className="addcols">
        {groups.map(({ g, list }) => (
          <div key={g.id}>
            <h3>{lang === 'en' ? g.en : g.es}</h3>
            <ul>
              {list.map((s) => {
                const first = splitLines(bi(s.includesEs, s.includesEn, lang))[0] ?? bi(s.descEs, s.descEn, lang);
                return (
                  <li key={s.id}>
                    <span>{bi(s.nameEs, s.nameEn, lang)}</span>
                    <Price s={s} />
                    {first && <small>{first}</small>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

async function Close({ phone }: { phone: string }) {
  const t = await getTranslations('services');
  return (
    <div className="svclose">
      <p>{t('closeText')}</p>
      <div className="svacts">
        <a className="pill solid" href={whatsappLink(phone, t('ctaText'))} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp />
          {t('cta')}
        </a>
        <Link className="pill" href="/terms">
          {t('terms')}
        </Link>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- /servicios */

/** /servicios: what is always included, a door to each coverage, then the add-ons. */
export async function ServicesIndex({ services, lang, phone, launchLabel }: Props) {
  const t = await getTranslations('services');
  const list = await Promise.all(
    coverages(services).map(async (c) => ({
      ...c,
      line: await coverageLine(c.id, c.list, lang),
      from: cheapest(c.list),
    })),
  );
  // photos only when every coverage has one, so the doors stay alike
  const withPhotos = list.every((c) => COVERAGE_PHOTOS[c.id].card);
  return (
    <div className="svpage gut view-in">
      <header className="svhero">
        <h1>{t('title')}</h1>
        <p>{t('lede')}</p>
      </header>
      <Included />
      <ul className={`doors${withPhotos ? '' : ' plain'}`}>
        {list.map((c) => {
          const name = groupName(c.id, lang);
          return (
            <li key={c.id}>
              <Link href={coverageHref(c.id, lang)}>
                {withPhotos && (
                  <Develop className="frame">
                    <SiteImage img={COVERAGE_PHOTOS[c.id].card!} alt="" sizes="(max-width: 860px) 100vw, 30vw" quality={80} />
                  </Develop>
                )}
                <h2>{name}</h2>
                <p className="from">
                  {t('from', { price: '' }).trim()} <span className="money">{formatUsd(c.from.priceCents)}</span>
                  {launchLabel && <em className="launch">{t('launch')}</em>}
                </p>
                <p className="line">{c.line}</p>
                <span className="more">
                  {t('packages')}
                  <IconArrow />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Addons services={services} lang={lang} />
      <Close phone={phone} />
    </div>
  );
}

/* ------------------------------------------------------ /servicios/[coverage] */

/** One coverage: its packages side by side, what it includes, how I work, and its photos when there are any. */
export async function CoverageDetail({ id, services, notes, lang, phone, launchLabel }: Props & { id: CoverageId; notes: ValueNote[] }) {
  const t = await getTranslations('services');
  const list = services.filter((s) => s.group === id);
  const name = groupName(id, lang);
  const photos = COVERAGE_PHOTOS[id];
  const line = await coverageLine(id, list, lang);
  // the notes these packages carry, in the order they are kept in the Studio
  const used = new Set(list.flatMap((s) => s.noteIds));
  const how = notes.filter((n) => used.has(n.id));
  const others = coverages(services).filter((c) => c.id !== id);

  return (
    <div className="svpage cov view-in">
      <header className={`covhero gut${photos.wide ? '' : ' plain'}`}>
        <div>
          <Link className="back small" href="/services">
            {t('allServices')}
          </Link>
          <h1>{name}</h1>
          <p className="from">
            {t('from', { price: '' }).trim()} <span className="money">{formatUsd(cheapest(list).priceCents)}</span>
            {launchLabel && <em className="launch">{t('launch')}</em>}
          </p>
          <p className="line">{line}</p>
        </div>
        {photos.wide && (
          <Develop className="frame wide">
            <SiteImage img={photos.wide} alt={t('photoAlt', { group: name, n: 1 })} sizes="(max-width: 860px) 100vw, 60vw" quality={82} priority />
          </Develop>
        )}
      </header>

      <section className="gut tiersec" aria-labelledby="tiers-title">
        <h2 id="tiers-title" className="sr">
          {t('packages')}
        </h2>
        <div className={`tiers n${list.length}`}>
          {list.map((s) => {
            const pkg = bi(s.nameEs, s.nameEn, lang);
            const [lead, ...rest] = ownLines(s, lang);
            return (
              <article key={s.id} className="tier">
                <h3>{pkg}</h3>
                <Price s={s} big />
                {lead && <p className="lead">{lead}</p>}
                {rest.length > 0 && (
                  <ul>
                    {rest.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                )}
                <a className="go" href={whatsappLink(phone, t('askText', { name: pkg, group: inSentence(name) }))} target="_blank" rel="noopener noreferrer">
                  {t('ask', { name: pkg })}
                  <IconArrow />
                </a>
              </article>
            );
          })}
        </div>
      </section>

      <div className="gut">
        <Included local={id === 'retratos'} />
      </div>

      {id === 'retratos' && <Travel lang={lang} />}

      {how.length > 0 && (
        <section className="gut how" aria-labelledby="how-title">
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

      {photos.more.length > 0 && (
        <section className="gut covphotos" aria-label={name}>
          {photos.more.map((img, i) => (
            <Develop key={img.src + i} className={`frame ${img.w >= img.h ? 'land' : 'port'}`}>
              <SiteImage img={img} alt={t('photoAlt', { group: name, n: i + 2 })} sizes="(max-width: 860px) 100vw, 45vw" quality={80} />
            </Develop>
          ))}
        </section>
      )}

      <div className="gut">
        {others.length > 0 && (
          <nav className="others" aria-label={t('otherCoverages')}>
            <p className="small">{t('otherCoverages')}</p>
            <ul className="covrows">
              {others.map((c) => (
                <li key={c.id}>
                  <Link href={coverageHref(c.id, lang)}>
                    <h3>{groupName(c.id, lang)}</h3>
                    <span className="from">
                      {t('from', { price: '' }).trim()}
                      <span className="money">{formatUsd(cheapest(c.list).priceCents)}</span>
                    </span>
                    <span className="ar">
                      <IconArrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <Close phone={phone} />
      </div>
    </div>
  );
}
