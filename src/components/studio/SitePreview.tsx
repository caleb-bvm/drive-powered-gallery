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
import { Dialog, LANGS, Seg, Wrong } from './form';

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
const DEVICES = [
  { id: 'computer', name: 'Computer' },
  { id: 'phone', name: 'Phone' },
] as const;

const LIGHTS = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
] as const;

/** The site without what would get in the way of looking at it again and again: the power-on, and links that leave the page. */
const QUIET = '.crt{display:none!important}.crt~.hero{animation:none!important}html{scroll-behavior:auto!important;scrollbar-width:none!important}html::-webkit-scrollbar{display:none}';

/**
 * The colours being chosen, over the ones the page came with. A sheet adopted by
 * the document goes after all of its own and adds nothing to its elements.
 */
function dress(win: Window | null | undefined, css: string) {
  // only the pages of Material 3 Expressive wear them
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
export function SiteFrame({ path, at, device, version, sync, fill, css = '' }: { /** colours of the interface, put on the page as they change */ css?: string; path: string; at?: string; device: Device; version: number; /** gives the server what is being edited */ sync: Sync; /** use all the height there is */ fill?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const frames = useRef(new Map<number, HTMLIFrameElement>());
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [live, setLive] = useState(-1);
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

  useEffect(() => {
    let on = true;
    sync().then((ok) => {
      if (!on) return;
      setLost(!ok);
      if (!ok) return;
      const n = ++seq.current;
      // the one in sight stays until the new one is ready
      setSheets((l) => [...l.filter((s) => s.n === liveNow.current), { n, path }]);
    });
    return () => {
      on = false;
    };
  }, [path, version, device, sync, tries]);

  const jump = (n: number, y?: number) => {
    const win = frames.current.get(n)?.contentWindow;
    if (!win) return;
    const spot = at && win.document.querySelector(at);
    // the bar of Material 3 Expressive stays over the page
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
    setSheets((l) => l.filter((s) => s.n >= n));
  };

  const wide = device === 'computer';
  const w = wide ? 1440 : 390;
  // a phone fills the height there is; a computer keeps the shape of a screen
  const scale = !room.w ? 0 : wide ? room.w / w : Math.min(1, room.w / w, room.h / 700);
  const h = !scale ? 0 : wide && !fill ? 1080 : Math.max(500, room.h / scale);
  const waiting = !lost && (live < 0 || sheets.some((s) => s.n > live));
  return (
    <div ref={box} className={`siteframe ${device}`} aria-busy={waiting}>
      <div className="sitescreen" style={{ width: w * scale, height: h * scale }}>
        {sheets.map((s) => (
          <iframe
            key={s.n}
            ref={(el) => void (el ? frames.current.set(s.n, el) : frames.current.delete(s.n))}
            title="The site with your changes"
            src={s.path}
            tabIndex={s.n === live ? 0 : -1}
            className={s.n === live ? 'on' : ''}
            style={{ width: w, height: h, transform: `scale(${scale})` }}
            onLoad={() => ready(s.n)}
          />
        ))}
        {waiting && <span className="scan" aria-hidden="true" />}
        {lost && (
          <div className="sitesay" role="alert">
            <p>The preview couldn’t be drawn. Your changes are still in this window.</p>
            <button type="button" className="pill" onClick={() => setTries((n) => n + 1)}>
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
  const both = !!ui?.expressive && lookOf(ui).mode === 'auto';
  const css = useMemo(() => (ui?.expressive ? siteSchemeCss(both ? { ...ui, mode: light } : ui) : ''), [ui, both, light]);
  const page = PAGE[tab];
  const path = tab === 'services' ? `${page[lang]}/${coverageSlug(cov)}` : page[lang];
  const lit = both && <Seg label="Light or dark, in the preview" options={LIGHTS} value={light} onChange={setLight} />;
  return { lang, setLang, path, at: page.at, css, lit };
}

const Covers = ({ cov, onCov }: Pick<Shown, 'cov' | 'onCov'>) => <Seg label="Services page" options={COVERAGES.map((x) => ({ id: x.id, name: groupTitle(x.id).es }))} value={cov} onChange={onCov} />;

const NoPage = () => <p className="small">This service has no page yet. It appears when one of its packages is available, in Services.</p>;

const Changes = ({ changes, onTab }: Pick<Shown, 'changes' | 'onTab'>) => (
  <ul className="changes">
    {changes.map((x) => (
      <li key={x.tab + x.text}>
        <button type="button" onClick={() => onTab(x.tab)}>
          <b>{PAGE[x.tab].name}</b>
          {x.text}
        </button>
      </li>
    ))}
  </ul>
);

/** Beside the form: the page being edited, and what is not on the site yet. */
export function SitePreview({ ui, tab, cov, onCov, onTab, drawn, sync, withPage, changes }: Shown) {
  const { lang, setLang, path, at, css, lit } = useView({ tab, cov, ui });
  const [device, setDevice] = useState<Device>('computer');
  return (
    <aside className="side">
      <div className="card dark monitor">
        <div className="row">
          <Seg label="Screen" options={DEVICES} value={device} onChange={setDevice} />
          {lit}
          <Seg label="Language of the preview" options={LANGS} value={lang} onChange={setLang} />
        </div>
        {tab === 'services' && <Covers cov={cov} onCov={onCov} />}
        {tab === 'services' && !withPage.includes(cov) ? <NoPage /> : <SiteFrame path={path} at={at} device={device} version={drawn} sync={sync} css={css} />}
        <div className="under">
          {changes.length ? (
            <>
              <p>Not on the site yet</p>
              <Changes changes={changes} onTab={onTab} />
            </>
          ) : (
            <p className="lamp on">Everything is published</p>
          )}
        </div>
      </div>
    </aside>
  );
}

/** The whole window for the site as it will be, and the button that publishes it. */
export function SiteReview({ ui, tab: first, cov, onCov, onTab, drawn, sync, withPage, changes, dirty, pending, ready, error, onPublish, onClose }: Shown & { dirty: boolean; pending: boolean; ready: boolean; error: string; onPublish: () => void; onClose: () => void }) {
  // the look is not a page: it is seen on any of them
  const [tab, setTab] = useState<SiteTab>(first === 'look' ? 'hero' : first);
  const { lang, setLang, path, at, css, lit } = useView({ tab, cov, ui });
  // on a phone, the site as a phone shows it, at its real size
  const [device, setDevice] = useState<Device>(() => (window.innerWidth < 700 ? 'phone' : 'computer'));
  return (
    <Dialog
      title="Preview"
      size="tall"
      onClose={onClose}
      foot={
        <>
          <Wrong>{error}</Wrong>
          {changes.length ? (
            <details className="todo">
              <summary>
                {changes.length} change{changes.length === 1 ? '' : 's'}
              </summary>
              <Changes changes={changes} onTab={(t) => (onTab(t), onClose())} />
            </details>
          ) : (
            <span className="lamp on">Everything is published</span>
          )}
          <button type="button" className="pill solid" disabled={!dirty || pending || !ready} onClick={onPublish}>
            {pending ? 'Publishing…' : 'Publish'}
          </button>
        </>
      }
    >
      <div className="reviewbar">
        <select aria-label="Page" value={tab} onChange={(e) => setTab(e.target.value as SiteTab)}>
          {(Object.keys(PAGE) as SiteTab[]).filter((k) => k !== 'look').map((k) => (
            <option key={k} value={k}>
              {PAGE[k].name}
            </option>
          ))}
        </select>
        {tab === 'services' && (
          <select aria-label="Services page" value={cov} onChange={(e) => onCov(e.target.value as CoverageId)}>
            {COVERAGES.map((x) => (
              <option key={x.id} value={x.id}>
                {groupTitle(x.id).es}
              </option>
            ))}
          </select>
        )}
        <Seg label="Screen" options={DEVICES} value={device} onChange={setDevice} />
        {lit}
        <Seg label="Language of the preview" options={[{ id: 'es', name: 'ES' }, { id: 'en', name: 'EN' }] as const} value={lang} onChange={setLang} />
      </div>
      {tab === 'services' && !withPage.includes(cov) ? <NoPage /> : <SiteFrame path={path} at={at} device={device} version={drawn} sync={sync} css={css} fill />}
    </Dialog>
  );
}
