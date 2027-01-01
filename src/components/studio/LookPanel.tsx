'use client';

/*
 * Studio > Site > Look: which of the two interfaces the site has, and the
 * colours of Material 3 Expressive. Every sample is painted with the tones the
 * site will really use, worked out by the same code (lib/m3-scheme.ts).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { photoColours } from '@/app/studio/look-actions';
import type { Img } from '@/lib/content-types';
import { cleanUi, CONTRAST_NAMES, CONTRASTS, lookOf, MODE_NAMES, MODES, PALETTES, presetOf, STYLE_NAMES, STYLES, type Look, type SiteUi } from '@/lib/interface';
import { rolesOf } from '@/lib/m3-scheme';
import type { PhotoColour } from '@/lib/photo-colours';
import { Card, Choice, Fields, Switch } from './form';
import { ColourField } from './PalettePicker';
import { small } from './photos';

const SHOWN = ['surface', 'primary', 'primary-container', 'secondary-container', 'tertiary-container'] as const;
type Tone = Record<(typeof SHOWN)[number], string>;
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

/** A look in small: its main colour and its three containers on the page. By device, the light one over the dark one. */
function Tones({ look }: { look: Look }) {
  return (
    <span className="tones" aria-hidden="true">
      {(look.mode === 'auto' ? [false, true] : [look.mode === 'dark']).map((dark) => {
        const t = tonesOf(look, dark);
        return (
          <span key={String(dark)} style={{ background: t.surface }}>
            {SHOWN.slice(1).map((k) => (
              <i key={k} style={{ background: t[k] }} />
            ))}
          </span>
        );
      })}
    </span>
  );
}

function Samples({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="palgroup" role="group" aria-label={title}>
      <span className="lbl">{title}</span>
      {hint && <span className="fhint">{hint}</span>}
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
        <p className="small" role="status">
          Looking at your photos…
        </p>
      ) : found === 'failed' ? (
        <div className="acts">
          <p className="small" role="alert">
            The photos could not be read.
          </p>
          <button type="button" className="pill sm" onClick={() => (setFound('looking'), setTries((n) => n + 1))}>
            Try again
          </button>
        </div>
      ) : found.length ? (
        <div className="pals dye">
          {found.map(({ color, src }) => {
            const img = photos.find((p) => p.src === src);
            return (
              <button key={color} type="button" className="pal" aria-pressed={look.color === color} aria-label={`The colour ${color} of one of your photos`} onClick={() => onPick(color)}>
                {img && <img src={small(img)} alt="" />}
                <Tones look={{ ...look, color }} />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="small">No colour stands out in them. Black and white photos have none to take.</p>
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
      <Card title="Interface">
        <Fields>
          <Switch
            label="Material 3 Expressive"
            hint={ui?.expressive ? 'On. Every visitor sees it. The colours of each client’s gallery stay their own.' : 'Off. Every visitor sees the original interface, in black, white and red.'}
            on={!!ui?.expressive}
            set={(expressive) => put({ expressive })}
          />
        </Fields>
        <p className="small">Both have the same pages, photos, words and addresses. Change whenever you want: the colours you choose are kept.</p>
      </Card>

      {ui?.expressive && (
        <>
          <Card title="Colours" hint="The whole site grows from one colour.">
            <Samples title="Palettes">
              <div className="pals four">
                {PALETTES.map((p) => (
                  <button key={p.id} type="button" className="pal" aria-pressed={preset?.id === p.id} onClick={() => put({ color: p.color, style: p.style })}>
                    <Tones look={{ ...look, color: p.color, style: p.style }} />
                    {p.name}
                  </button>
                ))}
              </div>
            </Samples>
            <FromPhotos photos={photos} look={look} onPick={(color) => put({ color })} />
            <div className="stack">
              <Fields>
                <ColourField size="full" name="Your own colour" hint="Press the square to choose it, or write its code." value={look.color} onChange={(color) => put({ color })} />
              </Fields>
            </div>
          </Card>

          <Card title="Style" hint="What is done with the colour.">
            <div className="pals four styles" role="group" aria-label="Style">
              {STYLES.map((style) => (
                <button key={style} type="button" className="pal" aria-pressed={look.style === style} onClick={() => put({ style })}>
                  <Tones look={{ ...look, style }} />
                  <span>
                    {STYLE_NAMES[style].name}
                    <small>{STYLE_NAMES[style].does}</small>
                  </span>
                </button>
              ))}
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
