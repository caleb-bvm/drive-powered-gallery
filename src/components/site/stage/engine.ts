/*
 * Runs the scenes of glsl.ts. One hidden WebGL canvas draws them all and each
 * header gets a copy in its own canvas: phones allow very few WebGL canvases,
 * and the Studio shows a dozen headers at once.
 *
 * It costs nothing while nobody looks: a header out of the window, in a hidden
 * tab or under an open photo stops. After its entrance a scene goes on at half
 * the pace, and a device that can't keep up draws fewer pixels.
 */
import { cleanHex, luminance } from '@/lib/palette';
import { hotOf, limitFor } from './caps';
import { curveFor, type Place } from './curves';
import { SCENES, VERT, type SceneId } from './glsl';

const UNIFORMS = ['uRes', 'uT', 'uEm', 'uNm', 'uTop', 'uG', 'uM', 'uS', 'uH', 'uD', 'uLight', 'uLim', 'uText', 'uWing', 'uC', 'uCn', 'uK', 'uPxH'] as const;
type Uniforms = Partial<Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>>;
interface Program {
  p: WebGLProgram;
  u: Uniforms;
}

export interface Options {
  /** Seconds before it starts. */
  delay?: number;
  /** Stop once the entrance is over (the cards of the Studio, all but the chosen one). */
  rest?: boolean;
  /** It could not be drawn: show something else. */
  onFail: () => void;
}

/** Most pixels one header draws in a frame; the light is soft, so a large screen doesn't need all of its own. */
const MAX_PIXELS = 1_500_000;
/** Clean strokes do need them, and they cost much less. */
const MAX_FLAT = 4_000_000;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let gl: WebGL2RenderingContext | null = null;
let sheet: HTMLCanvasElement | null = null;
let wing: WebGLTexture | null = null;
let wingLine: WebGLTexture | null = null;
let ext: { COMPLETION_STATUS_KHR: number } | null = null;
let programs = new Map<string, Program | 'wait' | 'bad'>();
let waiting = new Map<string, WebGLProgram>();
let broken = false;
let losses = 0;
const stages = new Set<Stage>();
let frame = 0;

function context(): WebGL2RenderingContext | null {
  if (gl || broken) return gl;
  sheet = document.createElement('canvas');
  gl = sheet.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) {
    broken = true;
    return null;
  }
  ext = gl.getExtension('KHR_parallel_shader_compile');
  sheet.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // a phone takes it back when it needs the memory; twice is enough to stop asking
    const all = [...stages];
    gl = null;
    wing = wingLine = null;
    programs = new Map();
    waiting = new Map();
    if (++losses > 2) broken = true;
    all.forEach((s) => (broken ? s.fail() : s.lost()));
    wake();
  });
  wing = texture(gl, drawWing());
  wingLine = texture(gl, drawWingLine());
  return gl;
}

function texture(g: WebGL2RenderingContext, from: TexImageSource, old?: WebGLTexture | null) {
  const t = old ?? g.createTexture();
  g.bindTexture(g.TEXTURE_2D, t);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, from);
  g.generateMipmap(g.TEXTURE_2D);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  return t;
}

/** The program of a part of a scene, or null while the device is still preparing it (it never holds the page). */
function program(g: WebGL2RenderingContext, key: string, vert: string, frag: string): Program | null | 'bad' {
  const have = programs.get(key);
  if (have === 'bad') return 'bad';
  if (have && have !== 'wait') return have;
  if (!have) {
    const p = g.createProgram()!;
    for (const [type, src] of [
      [g.VERTEX_SHADER, vert],
      [g.FRAGMENT_SHADER, frag],
    ] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      g.attachShader(p, s);
    }
    g.linkProgram(p);
    programs.set(key, 'wait');
    waiting.set(key, p);
    if (ext) return null;
  }
  const p = waiting.get(key)!;
  if (ext && !g.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) return null;
  waiting.delete(key);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) {
    if (!g.isContextLost()) console.warn(`[header] ${key}`, g.getProgramInfoLog(p), ...(g.getAttachedShaders(p) ?? []).map((s) => g.getShaderInfoLog(s)));
    programs.set(key, 'bad');
    return 'bad';
  }
  const u: Uniforms = {};
  for (const n of UNIFORMS) u[n] = g.getUniformLocation(p, n);
  const ready = { p, u };
  programs.set(key, ready);
  return ready;
}

const FORE = 'M8 150C26 96 92 26 188 12 226 8 250 24 244 58 236 104 196 146 132 160 86 168 40 164 8 158Z';
const HIND = 'M8 160C52 162 120 160 168 176 204 190 214 224 198 252 186 272 168 270 158 284 150 304 134 314 118 300 74 268 26 214 8 168Z';

/** One wing, painted once: red says which of the two colours, green how lit it is. The body is at the left edge. */
function drawWing(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const x = c.getContext('2d')!;
  const tint = (m: number, l: number, a = 1) => `rgba(${Math.round(m * 255)},${Math.round(l * 255)},0,${a})`;
  const [fore, hind] = [new Path2D(FORE), new Path2D(HIND)];
  const veins: [Path2D, number[][]][] = [
    [hind, [[196, 196], [206, 226], [186, 262], [152, 288], [118, 300], [84, 270], [48, 228]]],
    [fore, [[170, 16], [214, 14], [244, 34], [240, 74], [216, 112], [176, 144], [120, 160], [90, 52]]],
  ];
  for (const [path, ends] of veins) {
    const g = x.createRadialGradient(8, 158, 6, 8, 158, 250);
    g.addColorStop(0, tint(0.1, 0.42));
    g.addColorStop(0.45, tint(0.75, 0.86));
    g.addColorStop(0.8, tint(0.95, 1));
    g.addColorStop(1, tint(0.3, 0.6));
    x.save();
    x.clip(path);
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 320);
    // a dark edge that enters between the veins
    x.strokeStyle = tint(0, 0.16);
    x.lineWidth = 30;
    x.filter = 'blur(5px)';
    x.stroke(path);
    x.filter = 'none';
    x.lineWidth = 3.4;
    for (const [ex, ey] of ends) {
      x.beginPath();
      x.moveTo(8, 158);
      x.quadraticCurveTo(8 + (ex - 8) * 0.5 + (ey - 158) * 0.1, 158 + (ey - 158) * 0.42, ex, ey);
      x.stroke();
    }
    // light spots along the edge
    x.fillStyle = tint(1, 1);
    for (const [ex, ey] of ends) {
      const k = 0.93;
      x.beginPath();
      x.ellipse(8 + (ex - 8) * k, 158 + (ey - 158) * k, 5.5, 5.5, 0, 0, 7);
      x.fill();
    }
    x.restore();
  }
  // half of the body, and one antenna
  x.fillStyle = tint(0, 0.2);
  x.beginPath();
  x.ellipse(0, 176, 11, 62, 0, 0, 7);
  x.fill();
  x.strokeStyle = tint(0, 0.3);
  x.lineWidth = 4;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(3, 118);
  x.quadraticCurveTo(12, 70, 44, 52);
  x.stroke();
  return c;
}

/** The same wing in one line: red is the line, and the rest of its shape the background. */
function drawWingLine(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const x = c.getContext('2d')!;
  x.lineJoin = x.lineCap = 'round';
  const draw = (d: string, inner: number, cx: number, cy: number) => {
    const path = new Path2D(d);
    x.fillStyle = '#000';
    x.fill(path);
    x.strokeStyle = '#f00';
    x.lineWidth = 9;
    x.stroke(path);
    // a drop inside, as in the tattoos of those years
    x.save();
    x.translate(cx, cy);
    x.scale(inner, inner);
    x.translate(-cx, -cy);
    x.fillStyle = '#f00';
    x.fill(path);
    x.restore();
  };
  draw(HIND, 0.42, 128, 226);
  draw(FORE, 0.46, 158, 84);
  x.fillStyle = '#f00';
  x.beginPath();
  x.ellipse(0, 172, 9, 56, 0, 0, 7);
  x.fill();
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(2, 122);
  x.quadraticCurveTo(10, 70, 46, 48);
  x.stroke();
  return c;
}

const vec3 = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

class Stage {
  private ctx: CanvasRenderingContext2D | null;
  private place: Place | null = null;
  private top: [number, number] = [0, 0];
  private text: WebGLTexture | null = null;
  private mask = document.createElement('canvas');
  private line: number[] = [];
  private tones!: { g: number[]; m: number[]; s: number[]; h: number[]; d: number[]; light: number; lim: number[] };
  private seen = false;
  private began = 0;
  private last = 0;
  /** How much of its pixels it draws; less when the device falls behind. */
  private ease = 1;
  private slow = 0;
  private drawn = false;
  private quit: (() => void)[] = [];
  private dirty = true;
  private still = calm();

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly name: HTMLElement,
    readonly kind: SceneId,
    readonly opts: Options,
  ) {
    this.ctx = canvas.getContext('2d');
    const io = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      wake();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => this.touch());
    ro.observe(canvas);
    ro.observe(name);
    // another name of the same width (it is being typed in the Studio)
    const mo = new MutationObserver(() => this.touch());
    mo.observe(name, { childList: true, characterData: true, subtree: true });
    let gone = false;
    document.fonts?.ready.then(() => gone || this.touch());
    this.quit.push(
      () => io.disconnect(),
      () => ro.disconnect(),
      () => mo.disconnect(),
      () => (gone = true),
    );
  }

  /** Something changed its measures: look again before the next picture. */
  touch() {
    this.dirty = true;
    this.drawn = false;
    wake();
  }
  lost() {
    this.text = null;
    this.touch();
  }
  fail() {
    stages.delete(this);
    this.opts.onFail();
  }
  end() {
    this.quit.forEach((f) => f());
    stages.delete(this);
    if (this.text) gl?.deleteTexture(this.text);
  }

  /** Is there anything to draw now? */
  get active() {
    if (!this.seen) return false;
    if (this.still || this.resting) return !this.drawn;
    // an open photo or the show covers the page
    return !document.documentElement.classList.contains('held') || !!this.canvas.closest('.lb');
  }
  private get time() {
    return this.began ? (performance.now() - this.began) / 1000 - (this.opts.delay ?? 0) : 0;
  }
  private get resting() {
    return !!this.opts.rest && this.began > 0 && this.time > SCENES[this.kind].settled + 1;
  }

  /* where the words are, and a picture of them for the light to go around */
  private measure(g: WebGL2RenderingContext) {
    this.dirty = false;
    const w = this.canvas.offsetWidth;
    const h = this.canvas.offsetHeight;
    if (!w || !h) return void (this.place = null);
    const base = this.canvas.getBoundingClientRect();
    // the page may be scaled while it arrives
    const zoom = base.width / w || 1;
    const rel = (r: DOMRect) => ({ x: (r.left - base.left) / zoom, y: (r.top - base.top) / zoom, w: r.width / zoom, h: r.height / zoom });
    const css = getComputedStyle(this.name);
    const em = parseFloat(css.fontSize) || 40;

    const k = Math.min(1, 1024 / Math.max(w, h));
    this.mask.width = Math.max(1, Math.round(w * k));
    this.mask.height = Math.max(1, Math.round(h * k));
    const m = this.mask.getContext('2d')!;
    m.fillStyle = '#000';
    m.fillRect(0, 0, this.mask.width, this.mask.height);
    m.scale(this.mask.width / w, this.mask.height / h);
    m.globalCompositeOperation = 'lighter';

    // each letter in its place, however the browser set the lines
    m.font = `${css.fontWeight} ${em}px ${css.fontFamily}`;
    m.fillStyle = '#f00';
    const spacing = parseFloat(css.letterSpacing) || 0;
    const range = document.createRange();
    const edge = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    let first: { x: number; y: number } | null = null;
    for (const node of this.name.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const s = node.textContent ?? '';
      let i = 0;
      for (const ch of s) {
        range.setStart(node, i);
        range.setEnd(node, (i += ch.length));
        if (!ch.trim()) continue;
        const r = rel(range.getBoundingClientRect());
        if (!r.w) continue;
        const f = m.measureText(ch);
        const foot = r.y + ((f.fontBoundingBoxAscent || em * 0.9) / (f.fontBoundingBoxAscent + f.fontBoundingBoxDescent || em * 1.2)) * r.h;
        m.save();
        m.translate(r.x, foot);
        m.scale((r.w - spacing) / (f.width || 1), 1);
        m.fillText(ch, 0, 0);
        m.restore();
        // capitals and long letters; the empty part of the line does not count
        const cap = foot - em * 0.72;
        first ??= { x: r.x + r.w * 0.5, y: cap };
        edge.l = Math.min(edge.l, r.x);
        edge.r = Math.max(edge.r, r.x + r.w);
        edge.t = Math.min(edge.t, cap);
        edge.b = Math.max(edge.b, foot + em * 0.06);
      }
    }
    if (!first) return void (this.place = null);
    // the small words around it
    m.fillStyle = '#0f0';
    const near = this.canvas.parentElement!.querySelectorAll<HTMLElement>('[data-words]');
    const all = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    near.forEach((el) => {
      range.selectNodeContents(el);
      const r = rel(range.getBoundingClientRect());
      all.l = Math.min(all.l, r.x);
      all.t = Math.min(all.t, r.y);
      all.r = Math.max(all.r, r.x + r.w);
      all.b = Math.max(all.b, r.y + r.h);
    });
    if (near.length) {
      // where a scene has to mind them; it changes little by little, so no edge is seen
      const steps = 24;
      const soft = Math.min(72, Math.max(26, em * 0.75));
      m.fillStyle = `rgb(0 ${Math.ceil(255 / steps)} 0)`;
      for (let i = 0; i < steps; i++) {
        const out = 3 + (soft * i) / (steps - 1);
        const up = 2 + (Math.min(soft, em * 0.4) * i) / (steps - 1);
        m.beginPath();
        const at = [all.l - out - 4, all.t - up, all.r - all.l + (out + 4) * 2, all.b - all.t + up + out] as const;
        if (m.roundRect) m.roundRect(...at, out + 8);
        else m.rect(...at);
        m.fill();
      }
    }
    this.place = { w, h, em, name: { x: edge.l, y: edge.t, w: edge.r - edge.l, h: edge.b - edge.t } };
    this.top = /center/.test(css.textAlign) ? [(edge.l + edge.r) / 2, edge.t] : [first.x, first.y];
    this.line = curveFor(this.kind, this.place);
    this.text = texture(g, this.mask, this.text);

    const tone = (v: string, or: string) => cleanHex(css.getPropertyValue(v)) ?? or;
    const ground = tone('--black', '#0c0b0b');
    const mark = tone('--mark', '#c9180e');
    const star = tone('--star', '#c9180e');
    const ink = tone('--ink', '#f1f0ec');
    const light = luminance(ground) > 0.4;
    const hot = hotOf(star, light);
    this.tones = {
      g: vec3(ground),
      m: vec3(mark),
      s: vec3(star),
      h: vec3(hot),
      d: vec3(light ? star : hot),
      light: light ? 1 : 0,
lim: [limitFor(ink, ground, 4.6), limitFor(ink, ground, 3.2)],
    };
  }

  draw(now: number) {
    const g = context();
    if (!g) return this.fail();
    if (this.dirty) this.measure(g);
    if (!this.place || !this.ctx || !sheet) return;
    const scene = SCENES[this.kind];
    const ground = program(g, this.kind, VERT, scene.ground);
    const pieces = scene.pieces ? program(g, `${this.kind}+`, scene.pieces.vert, scene.pieces.frag) : null;
    if (ground === 'bad' || pieces === 'bad') return this.fail();
    if (!ground || (scene.pieces && !pieces)) return;
    if (!this.began) {
      this.began = now;
      this.last = 0;
    }
    const t = this.still ? scene.settled + 1.2 : this.time;
    if (t < 0) return;
    // slower once it has arrived
    const gap = now - this.last;
    if (t > scene.settled + 0.6 && gap < 30) return;
    if (this.last && gap < 200 && t < scene.settled) {
      this.slow = this.slow * 0.9 + (gap > 24 ? 0.1 : 0);
      if (this.slow > 0.55 && this.ease > (scene.flat ? 0.7 : 0.45)) {
        this.ease *= 0.78;
        this.slow = 0;
      }
    }
    this.last = now;

    const { w, h, em } = this.place;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.ease;
    const k = Math.min(dpr, Math.sqrt((scene.flat ? MAX_FLAT : MAX_PIXELS) / (w * h)));
    const [pw, ph] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    if (sheet.width < pw || sheet.height < ph) {
      sheet.width = Math.max(sheet.width, pw);
      sheet.height = Math.max(sheet.height, ph);
    }
    g.viewport(0, 0, pw, ph);
    g.enable(g.SCISSOR_TEST);
    g.scissor(0, 0, pw, ph);
    g.disable(g.BLEND);
    this.use(g, ground, t, k, ph);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (pieces) {
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      this.use(g, pieces, t, k, ph);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, scene.pieces!.count(w, h, em));
    }
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    } else this.ctx.clearRect(0, 0, pw, ph);
    this.ctx.drawImage(sheet, 0, sheet.height - ph, pw, ph, 0, 0, pw, ph);
    this.drawn = true;
  }

  private use(g: WebGL2RenderingContext, { p, u }: Program, t: number, k: number, ph: number) {
    const { w, h, em, name: n } = this.place!;
    const c = this.tones;
    g.useProgram(p);
    g.uniform2f(u.uRes!, w, h);
    g.uniform1f(u.uT!, t);
    g.uniform1f(u.uEm!, em);
    g.uniform4f(u.uNm!, n.x, n.y, n.w, n.h);
    g.uniform2f(u.uTop!, ...this.top);
    g.uniform3fv(u.uG!, c.g);
    g.uniform3fv(u.uM!, c.m);
    g.uniform3fv(u.uS!, c.s);
    g.uniform3fv(u.uH!, c.h);
    g.uniform3fv(u.uD!, c.d);
    g.uniform1f(u.uLight!, c.light);
    g.uniform2fv(u.uLim!, c.lim);
    g.uniform1f(u.uK!, k);
    g.uniform1f(u.uPxH!, ph);
    if (this.line.length) {
      g.uniform4fv(u.uC!, this.line);
      g.uniform1i(u.uCn!, this.line.length / 4);
    }
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, this.text);
    g.uniform1i(u.uText!, 0);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, SCENES[this.kind].flat ? wingLine : wing);
    g.uniform1i(u.uWing!, 1);
    g.activeTexture(g.TEXTURE0);
  }
}

function tick(now: number) {
  frame = 0;
  for (const s of [...stages]) if (s.active) s.draw(now);
  if ([...stages].some((s) => s.active)) wake();
  else idle();
}
function wake() {
  if (!frame && !document.hidden && stages.size) frame = requestAnimationFrame(tick);
}
/* what covers the page tells nobody when it leaves: look now and then */
let nap: ReturnType<typeof setTimeout> | undefined;
function idle() {
  clearTimeout(nap);
  if (stages.size && !document.hidden) nap = setTimeout(wake, 400);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);

/** Draws a scene in a canvas that lies behind a name. Returns how to end it. */
export function play(canvas: HTMLCanvasElement, name: HTMLElement, kind: SceneId, opts: Options): () => void {
  if (!context()) {
    opts.onFail();
    return () => {};
  }
  const s = new Stage(canvas, name, kind, opts);
  stages.add(s);
  wake();
  return () => s.end();
}
