'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { HeaderScene } from '@/components/site/stage/HeaderScene';
import { cleanInitials, HEADERS, iconColors, ICONS, iconMask, iconSvg, initialsOf, type HeaderId } from '@/lib/gallery-look';
import { relief } from '@/lib/icon-relief';
import { samePalette, themeVars, type NamedPalette, type Palette } from '@/lib/palette';
import { Text } from './form';
import { PalettePicker } from './PalettePicker';

export interface Look {
  palette: Palette;
  header: HeaderId;
  /** null = the site's own icon */
  icon: string | null;
}

export const sameLook = (a: Look, b: Look) => samePalette(a.palette, b.palette) && a.header === b.header && a.icon === b.icon;

export const headerName = (id: HeaderId) => HEADERS.find((h) => h.id === id)!.name;
export const iconName = (icon: string | null) => (!icon ? 'Site logo' : icon.startsWith('=') ? `Initials ${icon.slice(1)}` : (ICONS.find((i) => i.id === icon)?.name ?? ''));

/** Pixels of the icons in relief: twice the largest they are shown at. */
const RELIEF = 144;
const raised = new Map<string, string>();

/** The icon as a phone shows it, in relief, made on this device. */
async function raise(icon: string, { accent, second }: Palette): Promise<string> {
  const key = [icon, accent, second].join();
  const have = raised.get(key);
  if (have) return have;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(iconMask(icon))}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = RELIEF;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, RELIEF, RELIEF);
  const px = x.getImageData(0, 0, RELIEF, RELIEF).data;
  const mask = Float32Array.from({ length: RELIEF * RELIEF }, (_, i) => px[i * 4] / 255);
  x.putImageData(new ImageData(relief(mask, RELIEF, accent, second, 0.22), RELIEF, RELIEF), 0, 0);
  const url = c.toDataURL();
  if (raised.size > 300) raised.clear();
  raised.set(key, url);
  return url;
}

/** The icon drawn here, so that trying colours asks the server for nothing: as a phone shows it, or `flat`, as a browser tab does. */
export function GalleryIcon({ icon, palette, flat, className = '' }: { icon: string | null; palette: Palette; flat?: boolean; className?: string }) {
  const { bg, ink } = iconColors(palette);
  const key = [icon, palette.accent, palette.second].join();
  const [art, setArt] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!icon || flat) return;
    let gone = false;
    // while a colour is being dragged the flat one follows it; the relief comes when it stops
    const wait = setTimeout(() => raise(icon, palette).then((url) => !gone && setArt({ key, url }), () => {}), raised.has(key) ? 0 : 140);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, flat]);
  const src = !icon ? '/brand/icon.png' : !flat && art?.key === key ? art.url : `data:image/svg+xml,${encodeURIComponent(iconSvg(icon, bg, ink))}`;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`gicon ${className}`} src={src} alt="" />;
}

function HeaderCard({ id, name, hint, on, sample, look, onPick }: { id: HeaderId; name: string; hint: string; on: boolean; sample: string; /** its colours */ look: string; onPick: () => void }) {
  // a new key draws it again
  const [turn, setTurn] = useState(0);
  const again = () => setTurn((n) => n + 1);
  return (
    <button type="button" className="hcard" aria-pressed={on} onPointerEnter={again} onFocus={again} onClick={onPick}>
      <span className="hstage" aria-hidden="true">
        <HeaderScene key={turn} kind={id} look={look} rest />
        <b className="mname" data-name>
          {sample}
        </b>
      </span>
      <span className="hname">
        {name}
        <small>{hint}</small>
      </span>
    </button>
  );
}

const quiet = (h: (typeof HEADERS)[number]) => 'quiet' in h;
const xmas = (h: (typeof HEADERS)[number]) => 'xmas' in h;
const KINDS = [
  { name: 'Clean strokes', say: 'Flat colours and fine lines, as on the site.', all: HEADERS.filter(quiet) },
  { name: 'Christmas', say: 'Clean strokes too, for December. Red and green, or any colours.', all: HEADERS.filter(xmas) },
  { name: 'Light and metal', say: 'Fuller, with glow, depth and texture.', all: HEADERS.filter((h) => !quiet(h) && !xmas(h)) },
];

function HeaderPicker({ value, onChange, name, palette }: { value: HeaderId; onChange: (h: HeaderId) => void; name: string; palette: Palette }) {
  const first = name.trim().split(/\s+/)[0];
  const sample = first && first.length <= 9 ? first : 'Sofía';
  return (
    <div className="palgroup" role="group" aria-label="Animation of the header">
      <span className="lbl">Animation of the header</span>
      <span className="fhint">What moves behind the name, across the whole header, when the gallery and its show open. Point at one or tap it to play it.</span>
      {KINDS.map((k) => (
        <div key={k.name} className="hkind" role="group" aria-label={k.name}>
          <p>
            <b>{k.name}</b> {k.say}
          </p>
          <div className="hcards" style={themeVars(palette) as CSSProperties}>
            {k.all.map(({ id, name, hint }) => (
              <HeaderCard key={id} id={id} name={name} hint={hint} on={value === id} sample={sample} look={Object.values(palette).join()} onPick={() => onChange(id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function IconPicker({ value, onChange, name, palette }: { value: string | null; onChange: (i: string | null) => void; name: string; palette: Palette }) {
  const isText = !!value?.startsWith('=');
  const [text, setText] = useState(isText ? value!.slice(1) : '');
  const suggested = initialsOf(name) || 'VG';
  const letters = text || suggested;
  return (
    <div className="palgroup" role="group" aria-label="Icon">
      <span className="lbl">Icon</span>
      <span className="fhint">For the shortcut on a phone, raised in metal on the main colour of the gallery, and flat in the browser tab.</span>
      <div className="iown">
        <button type="button" className="icard" aria-pressed={!value} onClick={() => onChange(null)}>
          <GalleryIcon icon={null} palette={palette} />
          <span>
            Site logo
            <small>The one of every page</small>
          </span>
        </button>
        <button type="button" className="icard" aria-pressed={isText} onClick={() => (setText(letters), onChange(`=${letters}`))}>
          <GalleryIcon icon={`=${letters}`} palette={palette} />
          <span>
            Initials
            <small>{isText ? 'Written below' : `Such as ${letters}`}</small>
          </span>
        </button>
      </div>
      {isText && (
        <div className="fields initials">
          <Text
            label="Initials"
            hint="Up to 3: letters, numbers or &"
            value={text}
            autoComplete="off"
            spellCheck={false}
            onChange={(v) => {
              const t = cleanInitials(v);
              setText(t);
              // an empty field keeps showing the ones of the name
              onChange(`=${t || suggested}`);
            }}
          />
        </div>
      )}
      <div className="icards">
        {ICONS.map((i) => (
          <button key={i.id} type="button" className="icard" aria-pressed={value === i.id} onClick={() => onChange(i.id)}>
            <GalleryIcon icon={i.id} palette={palette} />
            {i.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Everything that dresses a client's gallery. The form that holds it shows the preview beside. */
export function LookPicker({
  value,
  onChange,
  name,
  saved,
  toast,
  part,
}: {
  value: Look;
  onChange: (l: Look) => void;
  name: string;
  saved: NamedPalette[];
  toast: (s: string) => void;
  /** Only one of the three; without it, one under the other. */
  part?: 'colours' | 'name' | 'icon';
}) {
  return (
    <div className="looks">
      {(!part || part === 'colours') && <PalettePicker value={value.palette} onChange={(palette) => onChange({ ...value, palette })} saved={saved} toast={toast} />}
      {(!part || part === 'name') && <HeaderPicker value={value.header} onChange={(header) => onChange({ ...value, header })} name={name} palette={value.palette} />}
      {(!part || part === 'icon') && <IconPicker value={value.icon} onChange={(icon) => onChange({ ...value, icon })} name={name} palette={value.palette} />}
    </div>
  );
}
