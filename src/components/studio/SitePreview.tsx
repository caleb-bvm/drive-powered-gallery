'use client';

import { useState } from 'react';
import type { SiteContent } from '@/lib/content-types';
import type { Shape } from '@/lib/hero-frames';
import { photoRows, ratioOf } from '@/lib/photo-rows';
import { groupTitle, visibleWall } from '@/lib/portfolio';
import { COVERAGES, coverageSlug, type CoverageId } from '@/lib/coverage';
import { LANGS, Seg } from './form';
import { Cut, HeroScreen } from './photos';

const PAGE = {
  hero: ['', 'The opening of the home page'],
  work: ['#series', 'Selected work on the home page'],
  services: ['/servicios', 'One page of the services'],
  portfolio: ['/portafolio', 'The opening of the portfolio'],
  about: ['/sobre-mi', 'The About page'],
  contact: ['#contact', 'The foot of every page'],
} as const;
const EN: Record<string, string> = { '/portafolio': '/en/work', '/sobre-mi': '/en/about' };

/** The part of the site being edited, in small, with what is written and chosen right now. */
export function SitePreview({ c, tab, cov, onCov, slide, onSlide }: { c: SiteContent; tab: keyof typeof PAGE; /** the services page shown */ cov: CoverageId; onCov: (id: CoverageId) => void; slide: number; onSlide: (n: number) => void }) {
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [shape, setShape] = useState<Shape>('wide');
  const t = (b: { es: string; en: string }) => (lang === 'en' && b.en.trim()) || b.es;
  const [path, what] = PAGE[tab];
  const slug = coverageSlug(cov, lang);
  const href = tab === 'services' ? (lang === 'es' ? `/servicios/${slug}` : `/en/services/${slug}`) : lang === 'es' ? path || '/' : EN[path] ?? `/en${path}`;
  const slides = c.hero.slides;
  const at = Math.min(slide, slides.length - 1);
  const lead = visibleWall(c)[0];

  return (
    <aside className="side">
      <div className="card dark monitor">
        <div className="row">
          <Seg label="Language of the preview" options={LANGS} value={lang} onChange={setLang} />
          {(tab === 'hero' || tab === 'portfolio') && (
            <Seg
              label="Screen"
              options={[
                { id: 'wide', name: 'Computer' },
                { id: 'tall', name: 'Phone' },
              ]}
              value={shape}
              onChange={setShape}
            />
          )}
        </div>

        {tab === 'hero' && (
          <>
            <HeroScreen photos={slides.map((s) => s.img)} at={at} shape={shape}>
              <div className="over">
                <h3>{t(c.hero.title)}</h3>
                <p>{t(c.hero.line)}</p>
                <small>{t(slides[at].caption)}</small>
              </div>
            </HeroScreen>
            {slides.length > 1 && (
              <div className="dots" role="group" aria-label="Slide in the preview">
                {slides.map((s, i) => (
                  <button key={i} type="button" aria-label={`Slide ${i + 1}`} aria-pressed={i === at} onClick={() => onSlide(i)} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'work' && (
          <div className="screen page">
            <p>{t(c.work.intro)}</p>
            {photoRows(c.work.pieces.slice(0, 5).map((p) => ratioOf(p.img))).map((row) => (
              <div key={row.items[0]} className="prow">
                {row.items.map((i) => {
                  const p = c.work.pieces[i];
                  return (
                    <figure key={i} style={{ flexGrow: ratioOf(p.img) }}>
                      <Cut img={p.img} ratio={ratioOf(p.img)} />
                      <figcaption>{t(p.title) || 'Untitled'}</figcaption>
                    </figure>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {tab === 'services' && (
          <>
            <Seg label="Services page in the preview" options={COVERAGES.map((x) => ({ id: x.id, name: t(groupTitle(x.id)) }))} value={cov} onChange={onCov} />
            <div className="screen page">
              <h3>{t(groupTitle(cov))}</h3>
              {c.services[cov][0] && <Cut img={c.services[cov][0]} ratio={1.5} />}
              {photoRows(c.services[cov].slice(1).map(ratioOf)).map((row) => (
                <div key={row.items[0]} className="prow">
                  {row.items.map((i) => {
                    const img = c.services[cov][i + 1];
                    return (
                      <figure key={img.src} style={{ flexGrow: ratioOf(img) }}>
                        <Cut img={img} ratio={ratioOf(img)} />
                      </figure>
                    );
                  })}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'portfolio' && (
          <div className={`screen ${shape}`}>
            {lead && (
              <div className="panels">
                <div>
                  <Cut img={lead.img} />
                </div>
              </div>
            )}
            <div className="over">
              <h3>{lang === 'es' ? 'Portafolio' : 'Portfolio'}</h3>
              <p>{t(c.portfolio.intro)}</p>
            </div>
          </div>
        )}

        {tab === 'about' && (
          <div className="screen page about">
            {c.about.portrait && <Cut img={c.about.portrait} ratio={0.8} />}
            <div>
              <h3>{t(c.about.title)}</h3>
              <p>{t(c.about.p1)}</p>
              <p>{t(c.about.p2)}</p>
            </div>
          </div>
        )}

        {tab === 'contact' && (
          <div className="screen page">
            <h3>{t(c.contact.heading)}</h3>
            <ul>
              {[c.contact.phone, c.contact.email, c.contact.instagram, c.contact.location].filter(Boolean).map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="row small">
          <span>{what}</span>
          <a href={href} target="_blank" rel="noopener">
            See it published
          </a>
        </div>
      </div>
    </aside>
  );
}
