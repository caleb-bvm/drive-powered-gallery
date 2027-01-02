'use client';

import { useEffect, useId, useMemo, useState, useTransition, type CSSProperties, type ReactNode } from 'react';
import { keepPalette, removePalette } from '@/app/studio/actions';
import { SymDownload, SymFavorite, SymSlideshow } from '@/components/m3/icons';
import { HeaderScene } from '@/components/m3/stage/HeaderScene';
import type { HeaderId } from '@/lib/gallery-look';
import { galleryRoles } from '@/lib/m3-scheme';
import { adjusted, cleanHex, PRESETS, samePalette, type NamedPalette, type Palette } from '@/lib/palette';
import { Confirm, Field, Fields, Wrong } from './form';
import { Fold } from './motion';
import { Cell } from './photos';
import { tried } from './tried';

const PARTS: { key: keyof Palette; name: string; hint: string }[] = [
  { key: 'ground', name: 'Background', hint: 'Behind the name, the photos and the bars' },
  { key: 'paper', name: 'Paper', hint: 'The words on a dark background' },
  { key: 'accent', name: 'Main colour', hint: 'Buttons and the chapter in use' },
  { key: 'second', name: 'Second colour', hint: 'Small lights and favourite hearts' },
];

/** Choices that go together, under their name. `bare`: the tab they are in already says it. */
export const Group = ({ title, hint, bare, children }: { title: string; hint?: string; bare?: boolean; children: ReactNode }) => (
  <div className="ch-group" role="group" aria-label={title}>
    <div>
      {!bare && <h3 className="t-title-m em">{title}</h3>}
      {hint && <p className="t-body-m muted">{hint}</p>}
    </div>
    {children}
  </div>
);

export function Swatch({ colors }: { colors: Palette }) {
  return (
    <span className="ch-swatch" aria-hidden="true">
      {PARTS.map((p) => (
        <i key={p.key} style={{ background: colors[p.key] }} />
      ))}
    </span>
  );
}

/** One colour: the system's own picker beside the code, which can be typed or pasted. */
export function ColourField({ name, hint, value, onChange, size = 's' }: { name: string; hint: string; size?: 's' | 'full'; value: string; onChange: (hex: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText((t) => (cleanHex(t) === value ? t : value)), [value]);
  const bad = !cleanHex(text);
  return (
    <Field id={id} size={size} label={name} hint={hint} bad={bad && 'Write it like #a84a62'}>
      <div className="s-line ch-colour">
        <input type="color" value={value} aria-label={`Choose: ${name}`} onChange={(e) => onChange(e.target.value)} />
        <input
          id={id}
          value={text}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={bad}
          aria-describedby={`${id}-h`}
          onChange={(e) => {
            setText(e.target.value);
            // three letters are also a colour, but he may still be typing the other three
            const full = e.target.value.replace('#', '').trim().length === 6 && cleanHex(e.target.value);
            if (full) onChange(full);
          }}
          onBlur={() => {
            const c = cleanHex(text);
            setText(c ?? value);
            if (c) onChange(c);
          }}
        />
      </div>
    </Field>
  );
}

export function PalettePicker({ value, onChange, saved, toast }: { value: Palette; onChange: (p: Palette) => void; saved: NamedPalette[]; toast: (s: string) => void }) {
  const nameId = useId();
  const [mine, setMine] = useState(saved);
  // the saved palette being worked on, so its changes can go back to it
  const [from, setFrom] = useState<string | null>(() => saved.find((x) => samePalette(x.colors, value))?.id ?? null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const own = mine.find((x) => x.id === from);
  const known = [...PRESETS, ...mine].some((x) => samePalette(x.colors, value));
  const notes = known ? [] : adjusted(value);
  const changed = !!own && (!samePalette(own.colors, value) || (!!name.trim() && name.trim() !== own.name));

  const pick = (x: NamedPalette, isMine: boolean) => {
    setFrom(isMine ? x.id : null);
    setName(isMine ? x.name : '');
    setSure(false);
    setError('');
    onChange(x.colors);
  };
  const keep = (id?: string) =>
    start(async () => {
      setError('');
      const r = await tried(keepPalette(name.trim() || (id && own?.name) || '', value, id));
      if (!r.ok) return setError(r.error);
      setMine((l) => (id ? l.map((x) => (x.id === id ? r.palette : x)) : [...l, r.palette]));
      setFrom(r.palette.id);
      setName(r.palette.name);
      toast(`"${r.palette.name}" saved`);
    });
  const drop = () =>
    own &&
    start(async () => {
      setError('');
      const r = await tried(removePalette(own.id));
      if (!r.ok) return setError(r.error);
      setMine((l) => l.filter((x) => x.id !== own.id));
      setFrom(null);
      setName('');
      setSure(false);
      toast(`"${own.name}" removed. Galleries that use it keep their colours`);
    });

  const list = (title: string, items: NamedPalette[], isMine: boolean) => (
    <Group title={title}>
      <div className="ch-pals">
        {items.map((x) => (
          <button key={x.id} type="button" className="ch-pick ch-pal m-state" aria-pressed={samePalette(x.colors, value)} onClick={() => pick(x, isMine)}>
            <Swatch colors={x.colors} />
            <b>{x.name}</b>
          </button>
        ))}
      </div>
    </Group>
  );

  return (
    <div className="ch-looks">
      {list('Palettes', PRESETS, false)}
      {mine.length > 0 && list('My palettes', mine, true)}
      <Group title="These colours" hint="Change any of the four.">
        <Fields>
          {PARTS.map((p) => (
            <ColourField key={p.key} name={p.name} hint={p.hint} value={value[p.key]} onChange={(c) => onChange({ ...value, [p.key]: c })} />
          ))}
          {(!known || own) && (
            <Field id={nameId} size="full" label={own ? 'Name of this palette' : 'Save these colours to use them again'} tag={own ? undefined : 'optional'}>
              <div className="ch-keep">
                <input
                  id={nameId}
                  value={name}
                  maxLength={40}
                  placeholder={own?.name ?? 'e.g. XV Valeria'}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    if (own ? changed : name.trim()) keep(own?.id);
                  }}
                />
                {own ? (
                  <span className="s-acts">
                    <button type="button" className="m-btn text xs m-state" disabled={pending} onClick={() => setSure(true)}>
                      Remove
                    </button>
                    {!known && name.trim() && name.trim() !== own.name && (
                      <button type="button" className="m-btn tonal xs m-state" disabled={pending} onClick={() => keep()}>
                        Save as new
                      </button>
                    )}
                    <button type="button" className="m-btn tonal xs m-state" disabled={pending || !changed} onClick={() => keep(own.id)}>
                      Update palette
                    </button>
                  </span>
                ) : (
                  <button type="button" className="m-btn tonal xs m-state" disabled={pending || !name.trim()} onClick={() => keep()}>
                    Save palette
                  </button>
                )}
              </div>
            </Field>
          )}
        </Fields>
        <Fold open={!!own && sure}>
          <Confirm bad yes="Remove it" pending={pending} error={error} onYes={drop} onNo={() => setSure(false)}>
            <p>Remove “{own?.name}” from your palettes? Galleries that use it keep their colours.</p>
          </Confirm>
        </Fold>
        {!(own && sure) && <Wrong>{error}</Wrong>}
        {notes.map((n) => (
          <p key={n} className="t-body-m muted">
            {n}
          </p>
        ))}
      </Group>
    </div>
  );
}

/** What the drawing behind a name takes its colours from, the same as in the gallery (.g-head in gallery.css). */
export function sceneVars(palette: Palette): CSSProperties {
  const { roles } = galleryRoles(palette);
  return { '--black': roles.surface, '--mark': roles.primary, '--star': roles.tertiary, '--ink': roles['on-surface'] } as CSSProperties;
}

/** The gallery in small, with the very roles its page will use: how it opens, its name and its photos. */
export function PalettePreview({ colors, name, photo, photoAt = 'center', shots = [], count, chapter, header, icon, line }: { colors: Palette; name: string; photo?: string; /** CSS position of the part of it that shows */ photoAt?: string; header: HeaderId; icon: ReactNode; /** Other photos of the gallery, for its grid. */ shots?: string[]; count?: number; chapter?: string; /** What goes under the name; each sentence has its own chip. */ line: string }) {
  const title = name.trim() || 'Client names';
  const dress = useMemo(() => {
    const { roles, dark } = galleryRoles(colors);
    return { ...Object.fromEntries(Object.entries(roles).map(([k, v]) => [`--md-${k}`, v])), ...sceneVars(colors), colorScheme: dark ? 'dark' : 'light' } as CSSProperties;
  }, [colors]);
  const long = Math.max(...title.split(/\s+/).map((w) => w.length), 6);
  return (
    <div className="ch-prev" style={dress} role="img" aria-label="The gallery in small">
      <div className="in">
        <div className="tab t-label-l em">
          {icon}
          <span>{title}</span>
        </div>
        {photo && (
          <div className="door">
            <div>
              <b className="t-title-l em">{title}</b>
              <span className="m-btn">Open the gallery</span>
            </div>
            <div className="pics">
              <img src={photo} alt="" style={{ objectPosition: photoAt }} />
              {shots.slice(1, 3).map((s) => (
                <img key={s} src={s} alt="" />
              ))}
            </div>
          </div>
        )}
        <div className={`head wears-${header}`}>
          <HeaderScene kind={header} look={Object.values(colors).join()} />
          <b className="t-hero" data-name style={{ '--len': long } as CSSProperties}>
            {title}
          </b>
          <span className="facts" data-words>
            {line.split('. ').map((f) => (
              <i key={f} className="t-label-m">
                {f}
              </i>
            ))}
          </span>
          <span className="does">
            <span className="m-btn">
              <SymDownload />
              Download
            </span>
            <span className="m-btn tonal">
              <SymSlideshow />
              Slideshow
            </span>
          </span>
        </div>
        <div className="roll">
          <div className="chips">
            <span className="m-chip" aria-pressed="true">
              All
              {!!count && <small>{count}</small>}
            </span>
            <span className="m-chip">
              <SymFavorite fill />
              Favourites
            </span>
            {chapter && <span className="m-chip">{chapter}</span>}
          </div>
          <div className="shots">
            {shots.length
              ? shots.slice(0, 6).map((s) => (
                  <Cell key={s}>
                    <img src={s} alt="" />
                  </Cell>
                ))
              : [1.5, 0.67, 1.5].map((r, i) => (
                  <Cell key={i} ratio={r}>
                    <i />
                  </Cell>
                ))}
          </div>
        </div>
      </div>
    </div>
  );
}
