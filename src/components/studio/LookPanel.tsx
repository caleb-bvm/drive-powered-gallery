'use client';

/*
 * Studio > Site > Look: which of the two interfaces the site has, and the
 * colours of Material 3 Expressive. Every sample is painted with the tones the
 * site will really use, worked out by the same code (lib/m3-scheme.ts).
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { photoColours } from '@/app/studio/look-actions';
import type { Img } from '@/lib/content-types';
import { cleanUi, CONTRAST_NAMES, CONTRASTS, lookOf, MODE_NAMES, MODES, PALETTES, presetOf, STYLE_NAMES, STYLES, type Look, type SiteUi } from '@/lib/interface';
import { rolesOf } from '@/lib/m3-scheme';
import type { PhotoColour } from '@/lib/photo-colours';
import { SymCheck, SymRefresh } from '@/components/m3/icons';
import { Load } from '@/components/m3/Load';
import { Card, Choice, Fields, Switch } from './form';
import { ColourField } from './PalettePicker';
import { small } from './photos';

const SHOWN = ['primary', 'primary-container', 'secondary-container', 'tertiary-container'] as const;
type Shown = (typeof SHOWN)[number];
type Tone = Record<Shown, string>;
const tones = new Map<string, Tone>();

function tonesOf({ color, style, contrast }: Look, dark: boolean): Tone {
  const key = [color, style, contrast, dark].join();
  let t = tones.get(key);
  if (!t) {
    // the picker of the system passes through hundreds of colours
    if (tones.size > 600) tones.clear();
    tones.set(key, (t = rolesOf({ color, style, contrast }, dark, [...SHOWN])));
  }
  return t;
}

/** A look in small: half of its main colour, a quarter of each of the other two, and its soft colour around them. By device, the light or the dark one as this screen is. */
function Swatch({ look, on }: { look: Look; on: boolean }) {
  const paint = (k: Shown) => (look.mode === 'auto' ? `light-dark(${tonesOf(look, false)[k]}, ${tonesOf(look, true)[k]})` : tonesOf(look, look.mode === 'dark')[k]);
  return (
    <span className="ed-swatch" style={{ background: paint('primary-container') }} aria-hidden="true">
      <i style={{ background: paint('primary') }} />
      <i style={{ background: paint('secondary-container') }} />
      <i style={{ background: paint('tertiary-container') }} />
      {on && (
        <b>
          <SymCheck />
        </b>
      )}
    </span>
  );
}

/** The look as it is now, with the words that go on each colour: light, dark or both. */
function InUse({ look }: { look: Look }) {
  const sides = useMemo(() => (look.mode === 'auto' ? [false, true] : [look.mode === 'dark']).map((dark) => ({ dark, c: rolesOf(look, dark) })), [look.color, look.style, look.mode, look.contrast]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ed-now" role="img" aria-label="The colours in use">
      {sides.map(({ dark, c }) => (
        <div key={String(dark)} style={{ background: c.surface, color: c['on-surface'], borderColor: c['outline-variant'] }}>
          <span className="t-label-m">{dark ? 'Dark' : 'Light'}</span>
          <span className="t-label-l em">
            {SHOWN.map((k) => (
              <i key={k} style={{ background: c[k], color: c[`on-${k}`] }}>
                Aa
              </i>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

function Samples({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="ed-samples" role="group" aria-label={title}>
      <h3 className="t-title-s em">{title}</h3>
      {hint && <p className="t-body-s muted">{hint}</p>}
      {children}
    </div>
  );
}

/** Colours out of the photos of the slideshow, each with the photo it comes from. */
function FromPhotos({ photos, look, onPick }: { photos: Img[]; look: Look; onPick: (color: string) => void }) {
  const [found, setFound] = useState<PhotoColour[] | 'looking' | 'failed'>('looking');
  const [tries, setTries] = useState(0);
  const srcs = [...new Set(photos.map((p) => p.src))].sort().join('\n');
  useEffect(() => {
    let on = true;
    photoColours(srcs.split('\n'))
      .catch(() => ({ ok: false as const }))
      .then((r) => on && setFound(r.ok ? r.colours : 'failed'));
    return () => {
      on = false;
    };
  }, [srcs, tries]);

  return (
    <Samples title="From your photos" hint="The colours that stand out in the slideshow of the home page.">
      {found === 'looking' ? (
        <p className="ed-wait t-body-m muted" role="status">
          <Load size={32} />
          Looking at your photos…
        </p>
      ) : found === 'failed' ? (
        <div className="s-acts">
          <p className="t-body-m" role="alert">
            The photos could not be read.
          </p>
          <button type="button" className="m-btn tonal m-state" onClick={() => (setFound('looking'), setTries((n) => n + 1))}>
            <SymRefresh />
            Try again
          </button>
        </div>
      ) : found.length ? (
        <div className="ed-pals dyes">
          {found.map(({ color, src }) => {
            const img = photos.find((p) => p.src === src);
            return (
              <button key={color} type="button" className="ed-pal dyed m-state" aria-pressed={look.color === color} aria-label={`The colour ${color} of one of your photos`} onClick={() => onPick(color)}>
                {img && <img src={small(img)} alt="" />}
                <Swatch look={{ ...look, color }} on={look.color === color} />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="t-body-m muted">No colour stands out in them. Black and white photos have none to take.</p>
      )}
    </Samples>
  );
}

export function LookPanel({ ui, photos, onChange }: { ui: SiteUi | undefined; photos: Img[]; onChange: (ui: SiteUi) => void }) {
  const look = lookOf(ui);
  const put = (part: SiteUi) => onChange(cleanUi({ ...ui, ...part }));
  const preset = presetOf(look);
  return (
    <>
      <Card title="Interface" hint="Both have the same pages, photos, words and addresses. Change whenever you want: the colours you choose are kept.">
        <Fields>
          <Switch
            label="Material 3 Expressive"
            hint={ui?.expressive ? 'On. Every visitor sees it. The colours of each client’s gallery stay their own.' : 'Off. Every visitor sees the original interface, in black, white and red.'}
            on={!!ui?.expressive}
            set={(expressive) => put({ expressive })}
          />
        </Fields>
      </Card>

      {ui?.expressive && (
        <>
          <Card title="Colours" hint="The whole site grows from one colour.">
            <InUse look={look} />
            <Samples title="Palettes">
              <div className="ed-pals">
                {PALETTES.map((p) => (
                  <button key={p.id} type="button" className="ed-pal m-state" aria-pressed={preset?.id === p.id} onClick={() => put({ color: p.color, style: p.style })}>
                    <Swatch look={{ ...look, color: p.color, style: p.style }} on={preset?.id === p.id} />
                    {p.name}
                  </button>
                ))}
              </div>
            </Samples>
            <FromPhotos photos={photos} look={look} onPick={(color) => put({ color })} />
            <Fields>
              <ColourField size="full" name="Your own colour" hint="Press the sample to choose it, or write its code." value={look.color} onChange={(color) => put({ color })} />
            </Fields>
          </Card>

          <Card title="Style" hint="What is done with the colour.">
            <div className="ed-box">
              <div className="ed-styles" role="group" aria-label="Style">
                {STYLES.map((style) => (
                  <button key={style} type="button" className="m-state" aria-pressed={look.style === style} onClick={() => put({ style })}>
                    <Swatch look={{ ...look, style }} on={look.style === style} />
                    <span>
                      <b>{STYLE_NAMES[style].name}</b>
                      <small>{STYLE_NAMES[style].does}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card title="Light and contrast">
            <Fields>
              <Choice size="l" label="Light or dark" hint="By device: each visitor sees the one their phone or computer uses." options={MODES.map((id) => ({ id, name: MODE_NAMES[id] }))} value={look.mode} onChange={(mode) => put({ mode })} />
              <Choice size="l" label="Contrast" hint="Words can be read in all three. More contrast sets them further apart." options={CONTRASTS.map((id) => ({ id, name: CONTRAST_NAMES[id] }))} value={look.contrast} onChange={(contrast) => put({ contrast })} />
            </Fields>
          </Card>
        </>
      )}
    </>
  );
}
