'use client';

import { useId, useState, type CSSProperties } from 'react';
import { NameMark } from '@/components/site/retro/NameMark';
import { cleanInitials, HEADERS, iconColors, ICONS, iconSvg, initialsOf, type HeaderId } from '@/lib/gallery-look';
import { samePalette, themeVars, type NamedPalette, type Palette } from '@/lib/palette';
import { PalettePicker, PalettePreview } from './PalettePicker';

export interface Look {
  palette: Palette;
  header: HeaderId;
  /** null = the site's own icon */
  icon: string | null;
}

export const sameLook = (a: Look, b: Look) => samePalette(a.palette, b.palette) && a.header === b.header && a.icon === b.icon;

export const headerName = (id: HeaderId) => HEADERS.find((h) => h.id === id)!.name;
export const iconName = (icon: string | null) => (!icon ? 'Site logo' : icon.startsWith('=') ? `Initials ${icon.slice(1)}` : (ICONS.find((i) => i.id === icon)?.name ?? ''));

/** The icon as the browser and the phone show it, drawn here so that trying colours asks the server for nothing. */
export function GalleryIcon({ icon, palette, className = '' }: { icon: string | null; palette: Palette; className?: string }) {
  const { bg, ink } = iconColors(palette);
  const src = icon ? `data:image/svg+xml,${encodeURIComponent(iconSvg(icon, bg, ink))}` : '/brand/icon.png';
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`gicon ${className}`} src={src} alt="" />;
}

function HeaderCard({ id, name, hint, on, sample, onPick }: { id: HeaderId; name: string; hint: string; on: boolean; sample: string; onPick: () => void }) {
  // a new key draws it again
  const [turn, setTurn] = useState(0);
  const again = () => setTurn((n) => n + 1);
  return (
    <button type="button" className="hcard" aria-pressed={on} onPointerEnter={again} onFocus={again} onClick={onPick}>
      <span className="hstage" aria-hidden="true">
        <b className="mname">
          {sample}
          <NameMark key={turn} kind={id} />
        </b>
      </span>
      <span className="hname">
        {name}
        <small>{hint}</small>
      </span>
    </button>
  );
}

function HeaderPicker({ value, onChange, name, palette }: { value: HeaderId; onChange: (h: HeaderId) => void; name: string; palette: Palette }) {
  const first = name.trim().split(/\s+/)[0];
  const sample = first && first.length <= 9 ? first : 'Sofía';
  return (
    <div className="palgroup" role="group" aria-label="Animation of the name">
      <span className="lbl">Animation of the name</span>
      <span className="fhint">What is drawn around the name when the gallery and its show open. Point at one to play it.</span>
      <div className="hcards" style={themeVars(palette) as CSSProperties}>
        {HEADERS.map((h) => (
          <HeaderCard key={h.id} {...h} on={value === h.id} sample={sample} onPick={() => onChange(h.id)} />
        ))}
      </div>
    </div>
  );
}

function IconPicker({ value, onChange, name, palette }: { value: string | null; onChange: (i: string | null) => void; name: string; palette: Palette }) {
  const id = useId();
  const isText = !!value?.startsWith('=');
  const [text, setText] = useState(isText ? value!.slice(1) : '');
  const suggested = initialsOf(name) || 'VG';
  const letters = text || suggested;
  return (
    <div className="palgroup" role="group" aria-label="Icon">
      <span className="lbl">Icon</span>
      <span className="fhint">For the browser tab and the shortcut on a phone, in the main colour of the gallery.</span>
      <div className="icards">
        <button type="button" className="icard" aria-pressed={!value} onClick={() => onChange(null)}>
          <GalleryIcon icon={null} palette={palette} />
          Site logo
        </button>
        <button type="button" className="icard" aria-pressed={isText} onClick={() => (setText(letters), onChange(`=${letters}`))}>
          <GalleryIcon icon={`=${letters}`} palette={palette} />
          Initials
        </button>
        {ICONS.map((i) => (
          <button key={i.id} type="button" className="icard" aria-pressed={value === i.id} onClick={() => onChange(i.id)}>
            <GalleryIcon icon={i.id} palette={palette} />
            {i.name}
          </button>
        ))}
      </div>
      {isText && (
        <div className="f initials">
          <label htmlFor={id}>Initials</label>
          <input
            id={id}
            value={text}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const t = cleanInitials(e.target.value);
              setText(t);
              // an empty field keeps showing the ones of the name
              onChange(`=${t || suggested}`);
            }}
          />
          <span className="fhint">Up to 3: letters, numbers or &amp;</span>
        </div>
      )}
    </div>
  );
}

/** Everything that dresses a client's gallery, beside a preview of it. */
export function LookPicker({
  value,
  onChange,
  name,
  photo,
  saved,
  toast,
  children,
}: {
  value: Look;
  onChange: (l: Look) => void;
  name: string;
  photo?: string;
  saved: NamedPalette[];
  toast: (s: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="palwork">
      <div className="stack looks">
        <PalettePicker value={value.palette} onChange={(palette) => onChange({ ...value, palette })} saved={saved} toast={toast} />
        <HeaderPicker value={value.header} onChange={(header) => onChange({ ...value, header })} name={name} palette={value.palette} />
        <IconPicker value={value.icon} onChange={(icon) => onChange({ ...value, icon })} name={name} palette={value.palette} />
      </div>
      <div className="stack palside">
        <PalettePreview colors={value.palette} name={name} photo={photo} header={value.header} icon={<GalleryIcon icon={value.icon} palette={value.palette} />} />
        {children}
      </div>
    </div>
  );
}
