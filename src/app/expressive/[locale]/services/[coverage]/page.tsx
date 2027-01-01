import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SymArrowBack } from '@/components/m3/icons';
import { BACK, Morph, Page } from '@/components/m3/Page';
import { Ask } from '@/components/m3/services/Ask';
import { Hop } from '@/components/m3/services/Hop';
import { How } from '@/components/m3/services/How';
import { Included } from '@/components/m3/services/Included';
import { Packages } from '@/components/m3/services/Packages';
import { PhotoLens, PhotoTile } from '@/components/m3/services/PhotoLens';
import { shapeVar } from '@/components/m3/shape';
import { SIGNATURE } from '@/components/m3/signature';
import { Footer } from '@/components/m3/site/Footer';
import { ServiceCards } from '@/components/m3/site/ServiceCards';
import { SiteImage } from '@/components/site/SiteImage';
import { getCosts, listNotes, listServices } from '@/lib/catalog';
import { getContent } from '@/lib/content';
import { doorPhotos, servicePhotos } from '@/lib/content-types';
import { coverageFromSlug } from '@/lib/coverage';
import { cheapest, coverageLine, coverages, groupName, lineLength } from '@/lib/offer';
import { photoRows, ratioOf } from '@/lib/photo-rows';
import { formatUsd } from '@/lib/pricing';
import { coverageMeta } from '@/lib/reading-meta';
import '@/components/m3/services/services.css';

export const generateMetadata = coverageMeta;

/** One service: its shape and colour, its packages, its photos when there are any, what it includes and how I work. */
export default async function CoveragePage({ params }: { params: Promise<{ locale: string; coverage: string }> }) {
  const { locale, coverage } = await params;
  setRequestLocale(locale);
  const lang = locale === 'en' ? 'en' : 'es';
  const id = coverageFromSlug(coverage)?.id;
  if (!id) notFound();
  const [t, tm, content, services, notes, costs] = await Promise.all([getTranslations('services'), getTranslations('m3.services'), getContent(), listServices({ publicOnly: true }), listNotes(), getCosts()]);
  const list = services.filter((s) => s.group === id);
  if (!list.length) notFound();

  const prices = !content.servicesOff?.prices;
  const all = coverages(services).map((c) => c.id);
  const name = groupName(id, lang);
  const line = await coverageLine(id, list, lang);
  const { cover, more } = servicePhotos(content, id);
  const photos = (cover ? [cover, ...more] : more).map((img, i) => ({ img, alt: t('photoAlt', { group: name, n: i + 1 }) }));
  const first = cover ? 1 : 0;
  // Travel is quoted privately, so its note only goes on quotes
  const used = new Set(list.flatMap((s) => s.noteIds));
  const how = notes.filter((n) => used.has(n.id) && n.id !== 'traslado');
  const { shape, to, tone, icon: Icon } = SIGNATURE[id];

  return (
    <Page>
      <PhotoLens photos={photos} label={name}>
        <section className="c-open">
          <div className="c-way">
            <Link className="m-btn text m m-state" href="/services" aria-label={t('allServices')} transitionTypes={BACK}>
              <SymArrowBack />
              <span>{t('allServices')}</span>
            </Link>
            {all.length > 1 && (
              <Morph name="services-hop">
                <Hop items={all.map((x) => ({ id: x, name: groupName(x, lang) }))} at={id} label={tm('coverages')} />
              </Morph>
            )}
          </div>
          <div className={`m-card tone ${tone} c-hero`} style={{ '--shape': shapeVar(shape), '--to': shapeVar(to) } as React.CSSProperties}>
            <div className="words">
              <h1 style={{ '--fit': lineLength(name) } as React.CSSProperties}>{name}</h1>
              <p className="t-lede muted">{line}</p>
              {prices && (
                <p className="from">
                  <span className="t-title-l">{t('from', { price: '' }).trim()}</span> <b className="t-display-m em">{formatUsd(cheapest(list).priceCents)}</b>
                  {costs.launchLabel && <span className="t-label-l launch">{t('launch')}</span>}
                </p>
              )}
              <Ask contact={content.contact} text={t('ctaText')} about={name} label={t('cta')} />
            </div>
            <div className="sign">
              <i className="halo" aria-hidden="true" />
              <Morph name={`service-${id}`}>
                {cover ? (
                  <PhotoTile n={0} alt={photos[0].alt} className="m-shape">
                    <SiteImage img={cover} alt="" sizes={`(max-width: 839px) ${Math.round(80 * Math.max(1, ratioOf(cover)))}vw, ${Math.round(40 * Math.max(1, ratioOf(cover)))}vw`} quality={82} priority />
                  </PhotoTile>
                ) : (
                  <span className="m-shape bare" aria-hidden="true">
                    <Icon fill />
                  </span>
                )}
              </Morph>
            </div>
          </div>
        </section>

        <section className="m3-sec c-first" aria-labelledby="packs-title">
          <div className="m3-head">
            <h2 className="t-display-m em" id="packs-title">
              {t('packages')}
            </h2>
          </div>
          <Packages list={list} group={name} tone={tone} lang={lang} phone={content.contact.phone} prices={prices} />
        </section>

        {more.length > 0 && (
          <section className="m3-sec c-photos" aria-label={name}>
            {photoRows(more.map(ratioOf)).map((row) => (
              <div key={row.items[0]} className="line">
                {row.items.map((i) => {
                  const r = ratioOf(more[i]);
                  return (
                    <PhotoTile key={more[i].src + i} n={i + first} alt={photos[i + first].alt} style={{ '--r': r } as React.CSSProperties}>
                      <SiteImage img={more[i]} alt="" sizes={`(max-width: 599px) 100vw, ${Math.ceil((94 * r) / row.sum)}vw`} quality={80} />
                    </PhotoTile>
                  );
                })}
              </div>
            ))}
          </section>
        )}
      </PhotoLens>

      <Included />
      {how.length > 0 && <How notes={how} lang={lang} />}

      {all.length > 1 && (
        <section className="m3-sec" aria-labelledby="others-title">
          <div className="m3-head">
            <h2 className="t-display-m em" id="others-title">
              {t('otherCoverages')}
            </h2>
          </div>
          <ServiceCards services={services} lang={lang} prices={prices} launchLabel={costs.launchLabel} photos={doorPhotos(content, all)} skip={id} />
        </section>
      )}
      <Footer />
    </Page>
  );
}
