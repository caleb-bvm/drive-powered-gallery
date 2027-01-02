'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { POWER_ON } from './PowerOn';

/*
 * Each page is a channel: static comes in when a link is pressed, covers the wait
 * and clears when the page is here. It fills the sheet of the page; the bar and the
 * places stay in sight. Its grain has the colours of the palette. One small WebGL
 * canvas, hidden and still the rest of the time; where there is none, or with less
 * motion asked for, pages change as usual. Studio > Site > Look turns it on and off.
 */

const IN = 90;
const HOLD = 170;
const OUT = 420;
/** The page that leaves takes this long to go, under the static (m3-through and the others, in tokens.css). */
const GONE = 120;
/** A page that never arrives must not leave the window covered. */
const LOST = 5000;

// Outside the component: changing the language draws the whole page again, and the static goes on.
let left = -Infinity;
let arrived = -Infinity;
let wake = () => {};

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The home page turns on only as the visit starts: the first change of page ends that, even halfway. */
const started = () => document.documentElement.classList.remove(POWER_ON);

function leave() {
  started();
  const now = performance.now();
  if (arrived >= left || now - left > LOST) left = now;
  wake();
}
function arrive() {
  const now = performance.now();
  // the back button gives no notice
  if (arrived >= left) left = now - IN;
  arrived = now;
  wake();
}
/** How much static there is, 0 to 1, or null when it is over. */
function amount(now: number) {
  const end = arrived >= left ? Math.max(arrived + GONE, left + IN + HOLD) : left + LOST;
  const go = Math.max(0, (now - end) / OUT);
  return go < 1 ? Math.min(1, (now - left) / IN) * (1 - go) ** 2 : null;
}

const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uWin;
uniform float uT;
uniform float uNoise;
uniform vec3 uLo;
uniform vec3 uHi;
out vec4 o;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, uWin.y - gl_FragCoord.y);
  float tick = floor(uT * 24.);
  vec2 cell = floor(at / vec2(3.2, 2.) / clamp(uWin.x / 1600., .8, 1.5));
  float g = hash(cell + tick * vec2(17.3, 41.7));
  float line = hash(vec2(cell.y, tick));
  // a dark bar rolls through it, as when the picture loses its place; it is dark and never flashes
  float roll = fract(at.y / uWin.y * .9 - uT * 1.7);
  float bar = smoothstep(0., .12, roll) * smoothstep(.34, .2, roll);
  float snow = (.04 + .5 * g * g + .12 * step(.93, line)) * (1. - .75 * bar);
  // it comes and goes by lines, not all at once
  float cover = uNoise * mix(smoothstep(0., .6, uNoise * 1.6 - line * .6), 1., uNoise);
  o = vec4(mix(uLo, uHi, snow) * cover, cover);
}`;

/** A colour of the palette, from 0 to 1, as the page has it now. */
function role(name: string) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(`--md-${name}`).trim();
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}
/** The dark and the light one of the main pair, which change places at night. */
const pair = () => [role('primary-container'), role('on-primary-container')].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));

function play(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  let at: (WebGLUniformLocation | null)[] = [];
  const build = () => {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    at = ['uWin', 'uT', 'uNoise', 'uLo', 'uHi'].map((u) => gl.getUniformLocation(prog, u));
  };
  build();
  let raf = 0;
  let tint: number[][] = [];
  const draw = () => {
    raf = 0;
    const now = performance.now();
    const noise = amount(now);
    canvas.hidden = noise === null || gl.isContextLost();
    if (noise === null) return;
    raf = requestAnimationFrame(draw);
    if (canvas.hidden) return;
    // its grain is larger than a pixel, so it needs no more than those of the page
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== w || canvas.height !== h) {
      [canvas.width, canvas.height] = [w, h];
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(at[0], w, h);
    gl.uniform1f(at[1], (now / 1000) % 600);
    gl.uniform1f(at[2], noise);
    gl.uniform3fv(at[3], tint[0]);
    gl.uniform3fv(at[4], tint[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const start = () => {
    if (raf) return;
    tint = pair();
    raf = requestAnimationFrame(draw);
  };
  const lost = (e: Event) => e.preventDefault();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', build);
  wake = start;
  start();
  return () => {
    cancelAnimationFrame(raf);
    if (wake === start) wake = () => {};
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', build);
  };
}

/** A press on a link to another page of the site. */
function goesAway(e: MouseEvent) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return false;
  const to = new URL(a.href, window.location.href);
  return to.origin === window.location.origin && to.pathname !== window.location.pathname && !to.pathname.startsWith('/api/');
}

/** Quotes stay clear of it. */
export function Static() {
  const pathname = usePathname();
  const away = pathname.startsWith('/quote');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (away || !canvas.current || calm()) return;
    const end = play(canvas.current);
    const press = (e: MouseEvent) => goesAway(e) && leave();
    document.addEventListener('click', press, true);
    return () => {
      document.removeEventListener('click', press, true);
      end?.();
    };
  }, [away]);

  const here = useRef<string>(undefined);
  useEffect(() => {
    if (here.current === pathname) return;
    const first = here.current === undefined;
    here.current = pathname;
    if (!first) started();
    // the page that opens the visit has nothing to arrive from; one drawn again by a change of language does
    if (!first || arrived < left) arrive();
  }, [pathname]);

  return away ? null : <canvas ref={canvas} className="fx-static" hidden aria-hidden="true" />;
}
