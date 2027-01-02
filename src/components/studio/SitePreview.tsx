'use client';

/*
 * The preview of the site: its real pages, drawn by the server with what is
 * being edited (lib/site-draft.ts), in a frame as wide as a computer or a
 * phone and made smaller to fit. Nothing here is a copy of the design.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { groupTitle } from '@/lib/portfolio';
import { COVERAGES, coverageSlug, type CoverageId } from '@/lib/coverage';
import { lookOf, type SiteUi } from '@/lib/interface';
import { siteSchemeCss } from '@/lib/m3-scheme';
import type { Change, SiteTab } from '@/lib/site-changes';
import { SymComputer, SymDarkMode, SymFullscreen, SymKeyboardArrowDown, SymKeyboardArrowUp, SymLightMode, SymRefresh, SymSmartphone } from '@/components/m3/icons';
import { Load } from '@/components/m3/Load';
import { Menu } from '@/components/m3/Menu';
import { Tip } from '@/components/m3/Tip';
import { Dialog, Seg, State, Wrong } from './form';

type Lang = 'es' | 'en';
type Device = 'computer' | 'phone';
type Light = 'light' | 'dark';

const PAGE: Record<SiteTab, { es: string; en: string; name: string; /** the part of the page to go to */ at?: string }> = {
  look: { es: '/', en: '/en', name: 'Look' },
  hero: { es: '/', en: '/en', name: 'Home' },
  work: { es: '/', en: '/en', name: 'Selected work', at: '#series' },
  services: { es: '/services', en: '/en/services', name: 'Services' },
  portfolio: { es: '/portfolio', en: '/en/portfolio', name: 'Portfolio' },
  about: { es: '/about', en: '/en/about', name: 'About' },
  contact: { es: '/', en: '/en', name: 'Contact', at: '#contact' },
};
/** Said beside its icon while there is room for it, and always to a screen reader. */
const word = (name: string) => <span className="ed-word">{name}</span>;
const DEVICES = [
  { id: 'computer', name: word('Computer'), icon: <SymComputer /> },
  { id: 'phone', name: word('Phone'), icon: <SymSmartphone /> },
] as const;
const LIGHTS = [
  { id: 'light', name: word('Light'), icon: <SymLightMode /> },
  { id: 'dark', name: word('Dark'), icon: <SymDarkMode /> },
] as const;
const LANGUAGES = [
  { id: 'es', name: <abbr title="Español">ES</abbr> },
  { id: 'en', name: <abbr title="English">EN</abbr> },
] as const;

/** The site without what would get in the way of looking at it again and again: the bar of the browser, and links that leave the page. */
const QUIET = 'html{scroll-behavior:auto!important;scrollbar-width:none!important}html::-webkit-scrollbar{display:none}';

/**
 * The colours being chosen, over the ones the page came with. A sheet adopted by
 * the document goes after all of its own and adds nothing to its elements.
 */
function dress(win: Window | null | undefined, css: string) {
  // a page that didn't load has nothing to wear them
  if (!css || !win?.document?.querySelector('.m3-bar')) return;
  const own = win as Window & { mgLook?: CSSStyleSheet; CSSStyleSheet: typeof CSSStyleSheet };
  if (!own.mgLook) {
    own.mgLook = new own.CSSStyleSheet();
    win.document.adoptedStyleSheets = [...win.document.adoptedStyleSheets, own.mgLook];
  }
  own.mgLook.replaceSync(css);
}

interface Sheet {
  n: number;
  path: string;
}

type Sync = () => Promise<boolean>;

/** One page in its frame. Each new version loads behind the one in sight and takes its place when it is ready, at the same height. */
export function SiteFrame({ path, at, device, version, sync, css = '' }: { /** colours of the interface, put on the page as they change */ css?: string; path: string; at?: string; device: Device; version: number; /** gives the server what is being edited */ sync: Sync }) {
  const box = useRef<HTMLDivElement>(null);
  const frames = useRef(new Map<number, HTMLIFrameElement>());
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [live, setLive] = useState(-1);
  /** The shape moves only when it is the screen that changes, not the window. */
  const [shape, setShape] = useState(false);
  const was = useRef(device);
  useLayoutEffect(() => {
    if (was.current === device) return;
    was.current = device;
    setShape(true);
    const t = setTimeout(() => setShape(false), 500);
    return () => clearTimeout(t);
  }, [device]);
  const seq = useRef(0);
  const seen = useRef<{ path: string; at?: string } | null>(null);
  const liveNow = useRef(-1);
  liveNow.current = live;
  const [lost, setLost] = useState(false);
  const [tries, setTries] = useState(0);

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** What the page in sight was asked for. */
  const asked = useRef('');
  useEffect(() => {
    let on = true;
    // drawing a page takes the computer's time: another one waits for the tab, or the screen, to stop moving
    const what = `${device} ${path}`;
    const moves = asked.current !== '' && asked.current !== what;
    const rest = new Promise((go) => setTimeout(go, moves ? 420 : 0));
    Promise.all([sync(), rest]).then(([ok]) => {
      if (!on) return;
      setLost(!ok);
      if (!ok) return;
      asked.current = what;
      const n = ++seq.current;
      // the one in sight stays until the new one is ready
      setSheets((l) => [...l.filter((s) => s.n <= liveNow.current), { n, path }]);
    });
    return () => {
      on = false;
    };
  }, [path, version, device, sync, tries]);

  const jump = (n: number, y?: number) => {
    const win = frames.current.get(n)?.contentWindow;
    if (!win) return;
    const spot = at && win.document.querySelector(at);
    // the bar stays over the page
    const bar = win.document.querySelector<HTMLElement>('.m3-bar')?.offsetHeight ?? 0;
    win.scrollTo(0, y ?? (spot ? spot.getBoundingClientRect().top + win.scrollY - bar : 0));
  };
  // another part of the page already in sight
  useEffect(() => {
    if (seen.current && seen.current.path === path && seen.current.at !== at) {
      seen.current = { path, at };
      jump(live);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, path]);

  useEffect(() => {
    for (const f of frames.current.values()) dress(f.contentWindow, css);
  }, [css]);

  const ready = (n: number) => {
    const win = frames.current.get(n)?.contentWindow;
    const mine = sheets.find((s) => s.n === n)?.path;
    if (!win || n <= live || !mine) return;
    try {
      const doc = win.document;
      doc.head.appendChild(Object.assign(doc.createElement('style'), { textContent: QUIET }));
      dress(win, css);
      // links would leave the page being edited
      win.addEventListener('click', (e) => (e.target as Element).closest?.('a') && (e.preventDefault(), e.stopPropagation()), true);
      const old = frames.current.get(live)?.contentWindow;
      const here = mine === path;
      const stay = here && seen.current?.path === path && seen.current.at === at && old ? old.scrollY : undefined;
      seen.current = { path: mine, at: here ? at : undefined };
      if (here) jump(n, stay);
    } catch {
      // a page that failed to load has nothing to prepare
    }
    setLive(n);
    setSheets((l) => l.filter((s) => s.n >= n || s.n === live));
  };
  // the one before goes when the new one covers it
  useEffect(() => {
    const t = setTimeout(() => setSheets((l) => (l.some((s) => s.n < live) ? l.filter((s) => s.n >= live) : l)), 300);
    return () => clearTimeout(t);
  }, [live]);

  // a computer as wide as there is room for, and as tall as it can be before the site takes it for
  // an upright tablet; a phone in the shape of one, or the whole screen when this is a phone
  const wide = device === 'computer';
  const w = wide ? 1440 : 390;
  const own = !wide && room.w < 500;
  const scale = !room.w || !room.h ? 0 : own ? Math.min(1, room.w / w) : Math.min(room.w / w, room.h / (wide ? 640 : 844), wide ? Infinity : 1.25);
  const h = !scale ? 0 : Math.min(room.h / scale, own ? Infinity : wide ? 1400 : 900);
  const waiting = !lost && (live < 0 || sheets.some((s) => s.n > live));
  return (
    <div ref={box} className={`ed-frame ${device}`} aria-busy={waiting}>
      <div className={shape ? 'ed-screen set' : 'ed-screen'} style={{ width: w * scale, height: h * scale }}>
        {sheets.map((s) => (
          <iframe
            key={s.n}
            ref={(el) => void (el ? frames.current.set(s.n, el) : frames.current.delete(s.n))}
            title="The site with your changes"
            src={s.path}
            tabIndex={s.n === live ? 0 : -1}
            className={s.n <= live ? 'on' : ''}
            style={{ width: w, height: h, left: `calc(50% - ${(w * scale) / 2}px)`, transform: `scale(${scale})` }}
            onLoad={() => ready(s.n)}
          />
        ))}
        {waiting && (
          <span className={live < 0 ? 'ed-load' : 'ed-load again'}>
            <Load on size={live < 0 ? 64 : 40} />
          </span>
        )}
        {lost && (
          <div className="ed-lost" role="alert">
            <p className="t-body-l">The preview couldn’t be drawn. Your changes are still in this window.</p>
            <button type="button" className="m-btn tonal m-state" onClick={() => setTries((n) => n + 1)}>
              <SymRefresh />
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface Shown {
  ui: SiteUi | undefined;
  tab: SiteTab;
  /** the services page shown */
  cov: CoverageId;
  onCov: (id: CoverageId) => void;
  onTab: (t: SiteTab) => void;
  drawn: number;
  sync: Sync;
  withPage: CoverageId[];
  changes: Change[];
}

function useView({ tab, cov, ui }: Pick<Shown, 'tab' | 'cov' | 'ui'>) {
  const [lang, setLang] = useState<Lang>('es');
  const [light, setLight] = useState<Light>(() => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  // by device, both can be looked at from here
  const both = lookOf(ui).mode === 'auto';
  const css = useMemo(() => siteSchemeCss(both ? { ...ui, mode: light } : ui), [ui, both, light]);
  const page = PAGE[tab];
  const path = tab === 'services' ? `${page[lang]}/${coverageSlug(cov)}` : page[lang];
  const [device, setDevice] = useState<Device>(() => (window.innerWidth < 700 ? 'phone' : 'computer'));
  const controls = (
    <>
      <Seg label="Screen" options={DEVICES} value={device} onChange={setDevice} />
      {both && <Seg label="Light or dark, in the preview" options={LIGHTS} value={light} onChange={setLight} />}
      <Seg label="Language of the preview" options={LANGUAGES} value={lang} onChange={setLang} />
    </>
  );
  return { frame: { path, at: page.at, css, device }, controls };
}

const NoPage = () => (
  <div className="ed-none">
    <SymComputer />
    <p className="t-body-l">This service has no page yet. It appears when one of its packages is available, in Services.</p>
  </div>
);

const changed = (n: number) => `${n} change${n === 1 ? '' : 's'}`;
const Published = () => <State is="on">Everything is published</State>;

/** What is not on the site yet, in a menu: each one leads to its part. */
const Changes = ({ changes, onPick }: { changes: Change[]; onPick: (t: SiteTab) => void }) => (
  <Menu
    up
    start
    label={`${changed(changes.length)} not on the site yet`}
    className="m-btn tonal m-state"
    button={
      <>
        {changed(changes.length)}
        <SymKeyboardArrowUp />
      </>
    }
  >
    {changes.map((x) => (
      <button key={x.tab + x.text} type="button" role="menuitem" className="ed-change m-state" onClick={() => onPick(x.tab)}>
        <small>{PAGE[x.tab].name}</small>
        {x.text}
      </button>
    ))}
  </Menu>
);

/** Beside the form: the page being edited, and what is not on the site yet. */
export function SitePreview({ ui, tab, cov, onTab, onFull, drawn, sync, withPage, changes }: Omit<Shown, 'onCov'> & { /** the whole window for it */ onFull: () => void }) {
  const { frame, controls } = useView({ tab, cov, ui });
  return (
    <aside className="m-card ed-side" aria-label="Preview">
      <div className="ed-views">
        {controls}
        <button type="button" className="m-icon tonal m-state" aria-label="Preview on the whole window" data-tip="" onClick={onFull}>
          <SymFullscreen />
          <Tip at="below">Whole window</Tip>
        </button>
      </div>
      {tab === 'services' && !withPage.includes(cov) ? <NoPage /> : <SiteFrame {...frame} version={drawn} sync={sync} />}
      {/* as tall with changes as without them, so the page over it keeps its size */}
      <div className="ed-foot">{changes.length ? <Changes changes={changes} onPick={onTab} /> : <Published />}</div>
    </aside>
  );
}

/** One of several pages, in a menu. */
function PageMenu<K extends string>({ label, options, value, onPick }: { label: string; options: { id: K; name: string }[]; value: K; onPick: (k: K) => void }) {
  const now = options.find((x) => x.id === value)!.name;
  return (
    <Menu
      start
      label={`${label}: ${now}`}
      className="m-btn tonal m-state"
      button={
        <>
          {now}
          <SymKeyboardArrowDown />
        </>
      }
    >
      {options.map((x) => (
        <button key={x.id} type="button" role="menuitemradio" aria-checked={x.id === value} className="m-state" onClick={() => onPick(x.id)}>
          {x.name}
        </button>
      ))}
    </Menu>
  );
}

/** The whole window for the site as it will be, and the button that publishes it. */
export function SiteReview({ ui, tab: first, cov, onCov, onTab, drawn, sync, withPage, changes, dirty, pending, ready, error, onPublish, onClose }: Shown & { dirty: boolean; pending: boolean; ready: boolean; error: string; onPublish: () => void; onClose: () => void }) {
  // the look is not a page: it is seen on any of them
  const [tab, setTab] = useState<SiteTab>(first === 'look' ? 'hero' : first);
  const { frame, controls } = useView({ tab, cov, ui });
  return (
    <Dialog
      title="Preview"
      size="tall"
      onClose={onClose}
      foot={
        <>
          <Wrong>{error}</Wrong>
          {changes.length ? (
            <Changes changes={changes} onPick={(t) => (onTab(t), onClose())} />
          ) : (
            <Published />
          )}
          <button type="button" className="m-btn m-state" disabled={!dirty || pending || !ready} onClick={onPublish}>
            {pending ? 'Publishing…' : 'Publish'}
          </button>
        </>
      }
    >
      <div className="ed-views">
        <div>
          <PageMenu label="Page" options={(Object.keys(PAGE) as SiteTab[]).filter((k) => k !== 'look').map((id) => ({ id, name: PAGE[id].name }))} value={tab} onPick={setTab} />
          {tab === 'services' && <PageMenu label="Services page" options={COVERAGES.map((x) => ({ id: x.id, name: groupTitle(x.id).es }))} value={cov} onPick={onCov} />}
        </div>
        {controls}
      </div>
      {tab === 'services' && !withPage.includes(cov) ? <NoPage /> : <SiteFrame {...frame} version={drawn} sync={sync} />}
    </Dialog>
  );
}
