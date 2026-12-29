'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import { keepPalette, removePalette } from '@/app/studio/actions';
import { NameMark } from '@/components/site/retro/NameMark';
import type { HeaderId } from '@/lib/gallery-look';
import { Field, Fields, Wrong } from './form';
import { adjusted, cleanHex, PRESETS, samePalette, themeVars, type NamedPalette, type Palette } from '@/lib/palette';

const PARTS: { key: keyof Palette; name: string; hint: string }[] = [
  { key: 'ground', name: 'Background', hint: 'Opening, bars and footer' },
  { key: 'paper', name: 'Paper', hint: 'Behind the photos' },
  { key: 'accent', name: 'Main colour', hint: 'Buttons, titles, the ring' },
  { key: 'second', name: 'Second colour', hint: 'Stars and favourite hearts' },
];

export function Swatch({ colors }: { colors: Palette }) {
  return (
    <span className="swatch" aria-hidden="true">
      {PARTS.map((p) => (
        <i key={p.key} style={{ background: colors[p.key] }} />
      ))}
    </span>
  );
}

/** One colour: the system's own picker beside the code, which can be typed or pasted. */
function ColourField({ name, hint, value, onChange }: { name: string; hint: string; value: string; onChange: (hex: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText((t) => (cleanHex(t) === value ? t : value)), [value]);
  const bad = !cleanHex(text);
  return (
    <Field id={id} size="s" label={name} hint={hint} bad={bad && 'Write it like #a84a62'}>
      <div className="colour">
        <input type="color" value={value} aria-label={`Choose: ${name}`} onChange={(e) => onChange(e.target.value)} />
        <input
          id={id}
          value={text}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={bad}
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
      const r = await keepPalette(name.trim() || (id && own?.name) || '', value, id);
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
      const r = await removePalette(own.id);
      if (!r.ok) return setError(r.error);
      setMine((l) => l.filter((x) => x.id !== own.id));
      setFrom(null);
      setName('');
      setSure(false);
      toast(`"${own.name}" removed. Galleries that use it keep their colours`);
    });

  const list = (title: string, items: NamedPalette[], isMine: boolean) => (
    <div className="palgroup" role="group" aria-label={title}>
      <span className="lbl">{title}</span>
      <div className="pals">
        {items.map((x) => (
          <button key={x.id} type="button" className="pal" aria-pressed={samePalette(x.colors, value)} onClick={() => pick(x, isMine)}>
            <Swatch colors={x.colors} />
            {x.name}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="looks">
      {list('Palettes', PRESETS, false)}
      {mine.length > 0 && list('My palettes', mine, true)}
      <Fields>
        {PARTS.map((p) => (
          <ColourField key={p.key} name={p.name} hint={p.hint} value={value[p.key]} onChange={(c) => onChange({ ...value, [p.key]: c })} />
        ))}
      </Fields>
      {notes.map((n) => (
        <p key={n} className="small">
          {n}
        </p>
      ))}
      {(!known || own) && (
        <div className="fields">
        <Field id={nameId} size="full" label={own ? 'Name of this palette' : 'Save these colours to use them again'} tag={own ? undefined : 'optional'}>
          <div className="palsave">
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
              <>
                <button type="button" className="pill" disabled={pending || !changed} onClick={() => keep(own.id)}>
                  Update palette
                </button>
                {!known && name.trim() && name.trim() !== own.name && (
                  <button type="button" className="pill" disabled={pending} onClick={() => keep()}>
                    Save as new
                  </button>
                )}
                <button type="button" className="pill quiet" disabled={pending} onClick={() => (sure ? drop() : setSure(true))}>
                  {sure ? 'Yes, remove it' : 'Remove'}
                </button>
              </>
            ) : (
              <button type="button" className="pill" disabled={pending || !name.trim()} onClick={() => keep()}>
                Save palette
              </button>
            )}
          </div>
          <Wrong>{error}</Wrong>
        </Field>
        </div>
      )}
    </div>
  );
}

const STAR = 'M50 0 52.5 44 69 31 56 47.5 100 50 56 52.5 69 69 52.5 56 50 100 47.5 56 31 69 44 52.5 0 50 44 47.5 31 31 47.5 44Z';

/** The gallery in small, with the very tones its page will use. */
export function PalettePreview({ colors, name, photo, photoAt = 'center', header, icon, line }: { colors: Palette; name: string; photo?: string; /** CSS position of the part of it that shows */ photoAt?: string; header: HeaderId; icon: React.ReactNode; /** What goes under the name. With it, the cover is behind the name and the phone is left out. */ line?: string }) {
  const star = (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d={STAR} fill="currentColor" />
    </svg>
  );
  const title = name.trim() || 'Client names';
  return (
    <div className="preview">
      <div className="mtab">
        {icon}
        <span>{title}</span>
      </div>
      <div className="mini" style={themeVars(colors) as React.CSSProperties}>
        <div className={`mhead${line && photo ? ' lit' : ''}`} style={line && photo ? ({ '--cover': `url(${photo})`, '--at': photoAt } as React.CSSProperties) : undefined}>
          <b className="mname">
            {title}
            {/* a new key plays the new choice */}
            <NameMark key={header} kind={header} />
          </b>
          <small>{line ?? 'The event, its place and its date'}</small>
          <span className="mbtns">
            <span>Show</span>
            <span className="on">Download</span>
          </span>
        </div>
        <div className="mpaper">
          <b>All</b>
          <small>120 photos</small>
          <div className="mgrid">
            {[0, 1, 2].map((i) => (
              <span key={i} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
                {i === 0 && (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" />
                  </svg>
                )}
              </span>
            ))}
          </div>
        </div>
        <div className="mcard">
          {star}
          <b>Chapter</b>
        </div>
      </div>
      {!line && (
        <div className="mphone">
          {icon}
          <span>The browser tab is above; this is its shortcut on a phone.</span>
        </div>
      )}
    </div>
  );
}
