/*
 * The light of the picture tube, on one WebGL canvas in front of the page.
 *
 * - The frame has volume and reflects what the screen shows. A very small copy of
 *   the page (its grounds, its cards and its photos, 48 by 27 dots) is painted as
 *   it scrolls, and the frame mirrors it: red beside the red section, white beside
 *   paper, and the colours of each photo that goes by.
 * - The glass has an edge, a glint and the reflection of a window, which move
 *   with the pointer or as the phone is tilted.
 * - Static covers the picture while the channel changes.
 *
 * It only draws when one of these changes; a still page costs nothing. The case
 * itself is drawn in Screen.tsx, so without WebGL the frame is still there.
 */
import { outline } from './shape';
import { onSignal, signal } from './signal';
import { calm } from '../motion';

const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uWin;    // the window, in CSS pixels
uniform float uK;     // drawn pixels in each
uniform float uTop;   // where the screen starts
uniform vec3 uTube;   // lip, bow, round
uniform vec3 uCase;
uniform vec2 uEye;    // where it is looked at from, -1 to 1
uniform float uT;
uniform float uNoise;
uniform float uHop;
uniform sampler2D uPage;
out vec4 o;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// distance to the edge of the picture: less than 0 on the glass, more on the frame
float edge(vec2 p, vec2 c) {
  vec2 q = abs(p) + uTube.y * (p.yx / c.yx) * (p.yx / c.yx);
  vec2 b = q - (c - uTube.x - uTube.z);
  return length(max(b, 0.)) + min(max(b.x, b.y), 0.) - uTube.z;
}
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
vec3 page(vec2 at) { return texture(uPage, clamp(at / uWin, .01, .99)).rgb; }

void main() {
  vec2 at = vec2(gl_FragCoord.x, uWin.y * uK - gl_FragCoord.y) / uK;
  vec2 c = vec2(uWin.x, uWin.y - uTop) * .5;
  vec2 p = at - vec2(c.x, uTop + c.y);
  float d = edge(p, c);
  vec2 n = normalize(vec2(edge(p + vec2(1, 0), c) - edge(p - vec2(1, 0), c), edge(p + vec2(0, 1), c) - edge(p - vec2(0, 1), c)) + 1e-5);
  float wide = clamp(uWin.x / 1600., .5, 1.5);
  float grain = hash(floor(at * 1.5)) - .5;

  // ---- the frame
  // the picture, seen in the slope of the frame: the further out, the deeper in the page and the softer
  vec2 in1 = at - n * (d * 2. + 8.);
  vec2 along = vec2(-n.y, n.x) * (10. + d * 1.4);
  vec3 lit = (page(in1) * 2. + page(in1 + along) + page(in1 - along) + page(in1 - n * 40.)) / 5.;
  float seen = 1. - uNoise * .75;
  lit = lit * seen + vec3(.3) * uNoise * .75;
  float slope = 15. * wide;
  // a glossy moulding around the glass, and the matt case after it
  float ring = 17. * wide;
  float gloss = 1. - smoothstep(ring - .7, ring + .7, d);
  vec3 glow = lit * mix(.075 * exp(-(d - ring) / (slope * 2.6)), .4 * exp(-max(d - 2., 0.) / slope), gloss);
  // on a light case there is less room for it: it never burns to white
  vec3 room = 1. - uCase;
  vec3 frame = uCase + glow * room * room;
  // the light of the room on the moulding: a fine line where the slope begins, brighter on the side it comes from
  float face = .5 + .5 * dot(n, normalize(vec2(-.35 - uEye.x * .7, -.9)));
  float ridge = exp(-pow((d - 3.2 * sqrt(wide)) / 1.1, 2.));
  frame += room * (.055 + .2 * face * face) * ridge;
  // where the moulding meets the case: a dark joint and the lit edge of the case behind it
  frame *= 1. - .6 * exp(-pow((d - ring) / (1.1 * wide), 2.));
  frame += room * (.03 + .07 * (1. - face)) * exp(-pow((d - ring - 2.4 * wide) / 1.1, 2.));
  frame *= 1. + grain * .16 * (1. - .7 * uCase.g);
  frame += grain * .012;
  // the joint between the frame and the glass
  frame *= mix(.12, 1., smoothstep(.2, 2.2, d));

  // ---- the glass
  float in0 = max(-d, 0.);
  float shade = .5 * exp(-in0 / (5. * wide)) + .17 * exp(-in0 / (46. * wide));
  // a window reflected on it, bent by the curve of the tube
  vec2 u = p / c.y;
  u *= 1. + .13 * dot(u, u);
  vec2 w = u - vec2(c.x / c.y * .62 - uEye.x * .16, -.5 - uEye.y * .12);
  w.x += w.y * .24;
  float size = min(1., c.x / c.y);
  w /= size;
  float pane = max(-box(w - vec2(-.19, 0.), vec2(.165, .3), .03), -box(w - vec2(.19, 0.), vec2(.165, .3), .03));
  float glare = smoothstep(-.035, .07, pane) * smoothstep(.42, -.34, w.y) * .05;
  // and the glint that runs along the edge
  float turn = max(0., dot(n, normalize(vec2(uEye.x * .9 + .45, -.8 + uEye.y * .5))));
  glare += .34 * pow(turn, 9.) * exp(-pow((in0 - 6.5 * wide) / (1.9 * wide), 2.));
  float a = 1. - (1. - shade) * (1. - glare);
  vec3 glass = vec3(glare);

  // ---- static, with the picture rolling out of place
  if (uNoise > .001 || uHop > .001) {
    float tick = floor(uT * 24.);
    vec2 cell = floor(at / vec2(3.2, 2.) / max(.8, wide));
    float g = hash(cell + tick * vec2(17.3, 41.7));
    float line = hash(vec2(cell.y, tick));
    float roll = fract(at.y / uWin.y * .9 - uT * 1.7);
    float bar = smoothstep(.0, .12, roll) * smoothstep(.34, .2, roll);
    float snow = .06 + .42 * g * g + .1 * step(.93, line);
    snow *= 1. - .75 * bar;
    // it comes and goes by lines, not all at once
    float cover = uNoise * mix(smoothstep(0., .6, uNoise * 1.6 - line * .6), 1., uNoise);
    glass = glass * (1. - cover) + vec3(snow) * cover;
    a = 1. - (1. - a) * (1. - cover);
    // a change of photo: a band that crosses, and a few torn lines
    float y = at.y / uWin.y - (1.15 - uHop * 1.3);
    float band = exp(-pow(y / .07, 2.)) * smoothstep(0., .25, uHop);
    float torn = band * (.1 + .3 * step(.72, line) * g);
    glass += vec3(torn) * (1. - a);
    a += torn * (1. - a);
  }

  float out1 = smoothstep(-.6, .6, d);
  o = mix(vec4(glass, a), vec4(clamp(frame, 0., 1.), 1.), out1);
}`;

const UNIFORMS = ['uWin', 'uK', 'uTop', 'uTube', 'uCase', 'uEye', 'uT', 'uNoise', 'uHop', 'uPage'] as const;

/** Parts of the page with a colour of their own, from the back to the front. */
const PLATES =
  ':is(.hero, .ticker, .wlead, .svsum, .access, .about, .sfoot, .room, .ghead, .bar), :is(main, .sfoot) :is(.tier, .doors li, .others li, .incl, .how, .card, .piece, .fways a, .pill.solid)';
const PHOTOS = 'main img';
/** The small copy of the page. */
const [MW, MH] = [48, 27];
/** Most pixels it draws: the light is soft and doesn't need all of a large screen. */
const MAX_PIXELS = 2_400_000;

interface Patch {
  /** in the measures of the page */
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string | ImageBitmap;
}

const clear = /^(transparent|rgba\(.*, 0\))$/;

/** Each photo in a dozen dots, made once and away from the main thread. */
const tiny = new WeakMap<HTMLImageElement, { src: string; map: ImageBitmap | null }>();
function dots(img: HTMLImageElement, ready: () => void): ImageBitmap | null {
  if (!img.complete || !img.naturalWidth) return null;
  const had = tiny.get(img);
  if (had && had.src === img.currentSrc) return had.map;
  const mine = { src: img.currentSrc, map: had?.map ?? null };
  tiny.set(img, mine);
  createImageBitmap(img, { resizeWidth: 14, resizeHeight: 14, resizeQuality: 'medium' }).then(
    (b) => {
      mine.map = b;
      ready();
    },
    () => {},
  );
  return mine.map;
}

function build(gl: WebGL2RenderingContext) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.bindAttribLocation(prog, 0, 'p');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn('The light of the screen could not be drawn', gl.getAttachedShaders(prog)?.map((s) => gl.getShaderInfoLog(s)).join(''));
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return Object.fromEntries(UNIFORMS.map((u) => [u, gl.getUniformLocation(prog, u)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}

const sketch = () => {
  const el = document.createElement('canvas');
  [el.width, el.height] = [MW, MH];
  return el.getContext('2d')!;
};

/** Lights the canvas over the hole `hole` leaves in the case. Returns how to turn it off. */
export function lightUp(canvas: HTMLCanvasElement, hole: HTMLElement): () => void {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return () => {};
  let u = build(gl);
  if (!u) return () => {};

  const still = calm();
  const html = document.documentElement;
  const next = sketch();
  const shown = sketch();
  let patches: Patch[] = [];
  let ground = '#ebeae6';
  let [w, h, top, k] = [0, 0, 0, 1];
  let slow = 1;
  let raf = 0;
  let last = 0;
  let late = 0;
  /** pictures still to draw until the light settles */
  let left = 0;
  let seen = '';
  const eye = { x: 0, y: 0, tx: 0, ty: 0 };

  const wake = (frames = 26) => {
    left = Math.max(left, frames);
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  };

  /** Where everything with a colour is. Read a few times a second, never while drawing. */
  const look = () => {
    if (document.hidden || html.classList.contains('held')) return;
    const [sx, sy] = [window.scrollX, window.scrollY];
    const near = (r: DOMRect) => r.width > 0 && r.height > 0 && r.bottom > -h && r.top < 2 * h;
    const found: Patch[] = [];
    const at = (r: DOMRect, fill: Patch['fill']) => found.push({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, fill });
    ground = getComputedStyle(document.body).backgroundColor;
    if (clear.test(ground)) ground = '#0c0b0b';
    for (const el of document.querySelectorAll(PLATES)) {
      const r = el.getBoundingClientRect();
      if (!near(r)) continue;
      const fill = getComputedStyle(el).backgroundColor;
      if (!clear.test(fill)) at(r, fill);
    }
    for (const img of document.querySelectorAll<HTMLImageElement>(PHOTOS)) {
      if (img.closest('.slide:not(.on)')) continue;
      const r = (img.parentElement ?? img).getBoundingClientRect();
      const map = near(r) && dots(img, () => ((seen = ''), wake()));
      if (map) at(r, map);
    }
    const sum = `${ground}${found.map((f) => `${f.y | 0},${f.x | 0},${f.h | 0},${typeof f.fill === 'string' ? f.fill : 'p'}`)}${document.querySelector('.slide.on')?.parentElement?.className}${[...document.querySelectorAll('.slide')].findIndex((s) => s.classList.contains('on'))}`;
    if (sum === seen) return;
    seen = sum;
    patches = found;
    wake();
  };

  const measure = () => {
    const r = hole.getBoundingClientRect();
    [w, h, top] = [r.width, r.bottom, r.top];
    k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))) * slow;
    const [cw, ch] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    if (cw === canvas.width && ch === canvas.height) return;
    [canvas.width, canvas.height] = [cw, ch];
    gl.viewport(0, 0, cw, ch);
    // in this same picture: a canvas that changes size is empty until it is drawn
    render(performance.now());
    wake(4);
  };

  const paintPage = () => {
    const [sx, sy] = [MW / w, MH / h];
    next.globalAlpha = 1;
    next.fillStyle = ground;
    next.fillRect(0, 0, MW, MH);
    for (const { x, y, w: pw, h: ph, fill } of patches) {
      const [l, t] = [(x - window.scrollX) * sx, (y - window.scrollY) * sy];
      if (t > MH || t + ph * sy < 0) continue;
      if (typeof fill === 'string') {
        next.fillStyle = fill;
        next.fillRect(l, t, pw * sx, ph * sy);
      } else next.drawImage(fill, l, t, pw * sx, ph * sy);
    }
    // the light takes a moment to follow, as on a tube
    shown.globalAlpha = 0.28;
    shown.drawImage(next.canvas, 0, 0);
  };

  const render = (now: number) => {
    if (!u || gl.isContextLost()) return;
    const { noise, hop } = signal(now);
    const { lip, bow, round } = outline(w, h - top, top);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shown.canvas);
    gl.uniform2f(u.uWin, w, h);
    gl.uniform1f(u.uK, canvas.height / h);
    gl.uniform1f(u.uTop, top);
    gl.uniform3f(u.uTube, lip, bow, round);
    gl.uniform3fv(u.uCase, tone);
    gl.uniform2f(u.uEye, eye.x, eye.y);
    gl.uniform1f(u.uT, (now / 1000) % 600);
    gl.uniform1f(u.uNoise, still ? 0 : noise);
    gl.uniform1f(u.uHop, still ? 0 : hop);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let tone = [0.047, 0.043, 0.043];
  const caseTone = () => {
    const m = getComputedStyle(hole).color.match(/[\d.]+/g);
    if (m && m.length >= 3) tone = m.slice(0, 3).map((x) => Number(x) / 255);
  };

  function draw(now: number) {
    raf = 0;
    if (document.hidden) return void (last = 0);
    const busy = !still && signal(now).busy;
    eye.x += (eye.tx - eye.x) * 0.09;
    eye.y += (eye.ty - eye.y) * 0.09;
    const moving = Math.abs(eye.tx - eye.x) + Math.abs(eye.ty - eye.y) > 0.004;
    paintPage();
    render(now);
    // a device that can't follow draws fewer pixels
    if (last && now - last < 200) late = now - last > 30 ? late + 1 : Math.max(0, late - 0.5);
    last = now;
    if (late > 16 && slow > 0.5) {
      late = 0;
      slow *= 0.75;
      measure();
    }
    if (--left > 0 || busy || moving) raf = requestAnimationFrame(draw);
    else last = left = 0;
  }

  const scroll = () => wake();
  const point = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    eye.tx = (e.clientX / w) * 2 - 1;
    eye.ty = (e.clientY / h) * 2 - 1;
    wake(1);
  };
  // the way the phone is held counts as straight
  let held: [number, number] | null = null;
  const tilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    held ??= [e.gamma, e.beta];
    held = [held[0] + (e.gamma - held[0]) * 0.01, held[1] + (e.beta - held[1]) * 0.01];
    const to = (v: number) => Math.max(-1, Math.min(1, v / 22));
    const [x, y] = [to(e.gamma - held[0]), to(e.beta - held[1])];
    if (Math.abs(x - eye.tx) + Math.abs(y - eye.ty) < 0.03) return;
    [eye.tx, eye.ty] = [x, y];
    wake(1);
  };
  const lost = (e: Event) => {
    e.preventDefault();
    canvas.style.visibility = 'hidden';
  };
  const back = () => {
    u = build(gl);
    if (!u) return;
    canvas.style.visibility = '';
    gl.viewport(0, 0, canvas.width, canvas.height);
    wake();
  };
  const awake = () => {
    look();
    wake(4);
  };

  caseTone();
  measure();
  look();
  const size = new ResizeObserver(measure);
  size.observe(hole);
  const eyeing = setInterval(() => {
    caseTone();
    look();
  }, 350);
  const off = onSignal(() => wake(4));
  window.addEventListener('scroll', scroll, { passive: true });
  document.addEventListener('visibilitychange', awake);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  if (!still) {
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('deviceorientation', tilt);
  }
  return () => {
    cancelAnimationFrame(raf);
    clearInterval(eyeing);
    size.disconnect();
    off();
    window.removeEventListener('scroll', scroll);
    window.removeEventListener('pointermove', point);
    window.removeEventListener('deviceorientation', tilt);
    document.removeEventListener('visibilitychange', awake);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', back);
  };
}
