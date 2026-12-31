/*
 * What the graphics card draws behind a client's name, over the whole header of
 * their gallery (engine.ts runs it). Each scene has a ground, painted on every
 * pixel, and may have pieces: many small quads that fly, fall or grow.
 *
 * Lengths are CSS pixels from the top left corner, and most sizes are parts of
 * uEm, the size of the letters, so a scene fits a phone, a television and a card
 * of the Studio. Only the colours of the gallery are used, and `finish` keeps
 * the words easy to read, whatever a scene paints behind them.
 */
import type { HeaderId } from '@/lib/gallery-look';
import { FLAT, LINES } from './lines';
import { FROST, XMAS } from './xmas';

/** Points a line can have (curves.ts). */
export const MAX_POINTS = 120;

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;      // the header
uniform float uT;       // seconds since it started
uniform float uEm;      // size of the letters
uniform vec4 uNm;       // the box of the words of the name: x, y, width, height
uniform vec2 uTop;      // over its first letter, or over its middle when it is centred
uniform vec3 uG;        // background
uniform vec3 uM;        // main colour, as seen on it
uniform vec3 uS;        // second colour, as seen on it
uniform vec3 uH;        // the hottest light
uniform vec3 uD;        // specks: a light on a dark background, a drop of colour on a light one
uniform float uLight;   // 1 on a light background
uniform vec2 uLim;      // the lightest (or darkest) it may get behind small and large words, as luminance
uniform float uK;       // pixels drawn for each one of the page
uniform sampler2D uText;  // r: the letters of the name, g: the small words
uniform sampler2D uWing;  // r: which colour, g: how lit, a: shape
uniform vec4 uC[${MAX_POINTS}]; // a line: x, y, how far along (0 to 1), width
uniform int uCn;
const float PI = 3.14159265;
float sat(float x){ return clamp(x, 0., 1.); }
float out3(float x){ x = 1. - sat(x); return 1. - x*x*x; }
float soft(float x){ x = sat(x); return x*x*(3. - 2.*x); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h2(p); return vec2(n, h2(p + n + 7.7)); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
float letters(vec2 p, float lod){ return textureLod(uText, p/uRes, lod).r; }
// a point of light with the eight points of the site's star
float flare(vec2 d){
  float r = length(d);
  vec2 e = abs(d), g = abs(rot(PI/4.)*d);
  return min(1., exp(-r*r*70.) + .9*exp(-e.x*e.y*420.)*exp(-r*4.2) + .4*exp(-g.x*g.y*900.)*exp(-r*7.) + .16*exp(-r*5.));
}
// what goes over what is there already
void lay(inout vec4 acc, vec3 c, float a){ a = sat(a); acc = vec4(c*a, a) + acc*(1. - a); }
float lum(vec3 c){ return dot(pow(c, vec3(2.2)), vec3(.2126, .7152, .0722)); }
// Behind words nothing is erased: a scene goes on as it is, and only what comes near the limit is eased under it (limitFor in caps.ts).
void hold(inout vec3 c, inout float a, float limit, float part, float amount, float tint){
  if (amount < .004) return;
  float lg = lum(uG), way = limit > lg ? 1. : -1., room = max((limit - lg)*way, 0.)*part + 1e-4;
  vec3 c2 = c; float a2 = a;
  for (int i = 0; i < 3; i++){
    float x = (lum(mix(uG, c2, a2)) - lg)*way; if (x <= room*.6) break;
    float y = i > 0 ? min(x, room) : room*(.6 + .4*(1. - exp(-(x/room - .6)/.4)));
    // it keeps its colour instead of turning grey
    if (i == 0 && tint > 0.) c2 = mix(c2, uM, min(.85, (1. - y/x)*1.4)); else a2 *= y/x;
  }
  c = mix(c, c2, amount); a = mix(a, a2, amount);
}
vec4 finish(vec4 acc, vec2 p, float part, float grain){
  float a = sat(acc.a);
  if (a < .002) return vec4(0);
  vec3 c = acc.rgb/max(acc.a, .001);
  if (uLight > .5 && grain > 0.) a = mix(pow(a, 1.55)*.8, a, smoothstep(.55, .95, a));
  hold(c, a, uLim.y, part, smoothstep(.02, .45, max(letters(p, 1.5), letters(p, 3.))), grain);
  // a flat colour changes only right behind the small words; light does it from afar
  hold(c, a, uLim.x, part, smoothstep(grain > 0. ? 0. : .7, grain > 0. ? .8 : .96, textureLod(uText, p/uRes, 1.).g), grain);
  // grain, as on the rest of the page; it also hides the steps of a soft light
  a = sat(a + (h2(p*1.7 + fract(uT)*31.) - .5)*(.012 + .07*a*(1. - a))*grain);
  return vec4(c*a, a);
}
`;

const GROUND_VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const ground = (scene: string, part = 1, grain = 1) => `${COMMON}
uniform float uPxH;
out vec4 o;
// specks of dust that light up in their turn; the size is in letters
float dust(vec2 p, float size, float speed, float seed){
  size *= max(uEm, 120.);                    // as sparse on a phone as on a computer
  vec2 q = p/size + vec2(seed*3.1, uT*speed + seed);
  vec2 c = floor(q); vec2 r = h22(c + seed);
  vec2 d = fract(q) - .2 - .6*r;
  float tw = pow(.5 + .5*sin(uT*(.6 + r.x*1.6) + r.y*40.), 3.);
  return exp(-dot(d, d)*size*size/(1.2 + r.y*2.4)) * tw * step(.35, r.x) * mix(1., .55, uLight);
}
// nearest point of the line: distance, how far along, width, side
vec4 line(vec2 p, float upto){
  vec4 best = vec4(1e5, 0., 1., 0.);
  for (int i = 0; i < uCn - 1; i++){
    vec4 a = uC[i], b = uC[i + 1];
    if (a.z > upto) break;
    vec2 ab = b.xy - a.xy; float k = sat(dot(p - a.xy, ab)/max(dot(ab, ab), .001));
    k = min(k, sat((upto - a.z)/max(b.z - a.z, 1e-5)));
    vec2 e = p - a.xy - ab*k; float d = length(e);
    float w = mix(a.w, b.w, k); if (d - w*uEm < best.x - best.z*uEm) best = vec4(d, mix(a.z, b.z, k), w, ab.x*e.y - ab.y*e.x);
  }
  return best;
}
vec2 along(float s){
  for (int i = 0; i < uCn - 1; i++) if (uC[i + 1].z >= s) return mix(uC[i].xy, uC[i + 1].xy, sat((s - uC[i].z)/max(uC[i + 1].z - uC[i].z, 1e-5)));
  return uC[uCn - 1].xy;
}
// a studio of soft lamps, reflected by metal
vec3 metal(vec3 n, vec3 rd, vec3 base){
  vec3 r = reflect(rd, n);
  float sky = smoothstep(-.5, .9, r.y);
  float lamp = smoothstep(.55, .95, sin(r.x*3.2 + r.y*2.1 + uT*.35)) * .75 + smoothstep(.8, .99, dot(r, normalize(vec3(-.5, .75, -.45))));
  float fres = pow(1. - sat(dot(n, -rd)), 3.);
  vec3 dark = mix(base*.16, base*.42, uLight);
  vec3 c = mix(dark, base*1.08, sky);
  c = mix(c, mix(base, vec3(1), .78), sat(lamp*.85));
  return mix(c, mix(base, vec3(1), .5), fres*.5);
}
${scene}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uPxH - gl_FragCoord.y)/uK;
  o = finish(scene(p), p, ${part.toFixed(2)}, ${grain.toFixed(1)});
}`;

/* ---- the grounds --------------------------------------------------------- */

const orbit = `
// distance to an ellipse, near enough, and the angle on it
vec2 ell(vec2 q, vec2 r){ float k = length(q/r); return vec2((k - 1.)*k/max(length(q/(r*r)), 1e-4), atan(q.y/r.y, q.x/r.x)); }
vec4 scene(vec2 p){
  vec4 acc = vec4(0);
  float em = uEm; vec2 c = uNm.xy + uNm.zw*.5;
  vec2 q = rot(-.07)*(p - c);
  vec2 R = uNm.zw*.5 + em*vec2(.36, .2);
  R.x = min(R.x, max(uRes.x - c.x, c.x) - em*.05);
  float open = soft(uT/2.4);
  // the haze the ring lights, and wide orbits that cross the header
  float far = length(q/R);
  lay(acc, uM, (.30/(1. + far*far*.55))*(.55 + .9*fbm(p/em*.9 + uT*.04))*open);
  for (int i = 1; i < 7; i++){
    float f = float(i); vec2 r2 = R + em*vec2(f*f*.24 + f*.5, f*f*.075 + f*.24);
    vec2 e = ell(q, r2);
    float a = e.y + uT*(.16/f) + f*2.1;
    float run = pow(.5 + .5*cos(a), 6.);
    float w = 1. + .01*em;
    lay(acc, mix(uM, uS, .5), exp(-abs(e.x)/w)*(.16 + .75*run)*sat(open*1.6 - f*.13)*(1. - f*.09));
    // its small planet
    vec2 pl = r2*vec2(cos(-uT*.16/f - f*2.1), sin(-uT*.16/f - f*2.1));
    float d = length(q - pl);
    lay(acc, uS, (smoothstep(em*.032 + 1., em*.032 - .5, d) + .4*exp(-d/(em*.07)))*open);
  }
  // the ring: many thin ones, close together where it is near
  vec2 e = ell(q, R);
  float near = .5 - .5*cos(e.y - 2.4);
  float w = em*(.012 + .085*near*near);
  float in_ = -e.x/w;
  float turn = mod(e.y + 2.6, 2.*PI)/(2.*PI);
  float drawn = smoothstep(turn - .02, turn + .02, open*1.05);
  float bands = .62 + .38*sin(e.x/em*150. + 2.*vn(vec2(e.y*3., e.x/em*30.)));
  float body = smoothstep(-.1, .06, in_)*smoothstep(1.06, .75, in_);
  float grit = .75 + .5*vn(vec2(e.y*em*.35 + uT*3., e.x*.7));
  float star = uT*.24 + 5.75;            // where the star is
  float behind = mod(star - e.y, 2.*PI);
  float trail = exp(-behind*1.5)*smoothstep(2.4, 3., uT);
  vec3 rc = mix(uM, uH, sat(trail*.9 + .25*pow(near, 4.)*bands));
  lay(acc, rc, body*mix(1., bands*grit, near)*drawn);
  lay(acc, mix(uM, uS, trail), exp(-abs(e.x + w*.5)/(em*.12))*(.32 + .5*trail)*drawn*(1. - body));
  // the star travels on it
  float on = smoothstep(1.7, 2.5, uT);
  vec2 sp = R*vec2(cos(star), sin(star));
  vec2 v = rot(.12)*(q - sp)/em;
  float big = 1.35*on*(1. + 1.2*exp(-pow((uT - 2.2)*3., 2.)));
  float fl = flare(v/max(big, .01));
  lay(acc, mix(uS, uH, smoothstep(.45, 1., fl)), fl*on);
  lay(acc, uS, exp(-abs(v.y)*70.)*exp(-abs(v.x)*.9)*.5*on);
  float du = dust(p, .42, -.02, 1.) + dust(p, .23, -.035, 2.);
  lay(acc, uS, du*.75*open);
  return acc;
}`;

const crown = `
float gBall;
float map(vec3 q){
  float a = atan(q.z, q.x), n = 7.;
  float k = a/(2.*PI)*n; float tri = 1. - abs(fract(k) - .5)*2.;
  float R = .46 + .13*q.y;
  float top = .20 + .44*pow(1. - tri, 1.25);
  float len = length(q.xz);
  float shell = max(max(abs(len - R) - .016, q.y - top), -q.y);
  float rim = min(length(vec2(len - .462, q.y - .015)), length(vec2(len - .478, q.y - .15))) - .026;
  float sa = (floor(k + .5))/n*2.*PI;
  vec3 tip = vec3(cos(sa)*.545, .665, sin(sa)*.545);
  float ball = length(q - tip) - .052;
  float ja = (floor(k) + .5)/n*2.*PI;
  vec3 jw = vec3(cos(ja)*.482, .083, sin(ja)*.482);
  ball = min(ball, length(q - jw) - .04);
  gBall = step(ball, min(shell, rim));
  return min(min(shell*.75, rim), ball);
}
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm;
  float fall = sat((uT - .5)/.75); float drop = 1. - fall*fall;
  float hit = uT - 1.25; float bounce = hit > 0. ? abs(sin(hit*8.))*exp(-hit*4.5)*.10 : 0.;
  float size = min(em*.95, uTop.y*1.15);
  // whole, also when the name begins at the edge of a phone
  vec2 c = vec2(clamp(uTop.x, size*.62 + 6., uRes.x - size*.62 - 6.), uTop.y - size*.22);
  c.y -= size*(drop*1.7 + bounce);
  float lit = smoothstep(.1, 1., uT);
  // the beam of a lamp comes down on it and opens over the header
  vec2 L = vec2(c.x + em*1.5, -em*1.1), dir = normalize(vec2(c.x, uTop.y) - L);
  vec2 v = p - L; float al = dot(v, dir), ac = abs(dot(v, vec2(-dir.y, dir.x)));
  float cone = smoothstep(.36, .0, ac/max(al, 1.))*step(0., al);
  float smoke = fbm(p/em*vec2(1.1, 1.5) + vec2(-uT*.07, uT*.03));
  lay(acc, uS, cone*(.18 + .55*smoke)*lit*exp(-al/(em*4.5)));
  // light that spreads from the crown, and long silk folds to the end of the header
  vec2 d = (p - c)/em; float r = length(d);
  float wave = max(0., hit);
  lay(acc, uS, .5*exp(-r*1.3)*(.6 + .6*smoke)*smoothstep(-.1, .5, hit));
  float fold = sin(p.x/em*.9 + 2.6*fbm(vec2(p.x/em*.35, p.y/em*.5 - uT*.05)) + p.y/em*1.7);
  float silk = pow(.5 + .5*fold, 5.);
  lay(acc, mix(uM, uS, .35*silk), (.10 + .42*silk)*smoothstep(0., 1.6, wave - r*.09)*(.45 + .55*smoke));
  // the ring of light when it touches
  lay(acc, uH, exp(-pow((r - wave*3.2)*7., 2.))*exp(-wave*2.6)*.6*step(0., hit));
  // gold dust
  float du = dust(p, .5, -.10, 3.) + dust(p, .28, -.16, 5.) + dust(p, .17, -.2, 9.)*.7;
  lay(acc, mix(uS, uD, .4), du*(.35 + .8*cone + .6*exp(-r*.8))*lit);
  // the crown itself
  vec2 s = rot(.24*(1. - drop) - drop*.7)*(p - c)/size;
  if (max(abs(s.x), abs(s.y)) < .72 && uT > .45){
    vec3 ro = vec3(s.x*1.18, -s.y*1.18, -2.4), rd = normalize(vec3(s.x*.12, -s.y*.12, 1.));
    float tl = -.36; mat2 tilt = rot(tl), spin = rot(uT*.22 + 5.*exp(-max(uT - .5, 0.)*1.6));
    float t = 1.5, dd = 1.; vec3 q, near_; float minD = 1., px = 1.18/(size*uK);
    for (int i = 0; i < 64; i++){
      q = ro + rd*t; q.yz = tilt*q.yz; q.y += .33; q.xz = spin*q.xz;
      dd = map(q); if (dd < minD){ minD = dd; near_ = q; }
      if (dd < .0015 || t > 3.8) break; t += dd*.8;
    }
    if (minD < px){
      q = near_; map(q);
      float jewel = gBall*step(q.y, .3), ball = gBall;
      vec2 e = vec2(.002, 0.);
      vec3 n = normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx)));
      n.xz = n.xz*spin; n.yz = n.yz*tilt;
      vec3 base = mix(uS, uM, jewel);
      vec3 col = metal(n, rd, base);
      col = mix(col, vec3(1), .35*jewel*pow(sat(dot(reflect(rd, n), normalize(vec3(-.4, .8, -.5)))), 8.));
      float inside = step(length(q.xz), .455 + .13*q.y)*(1. - ball);
      col *= 1. - .5*inside;
      lay(acc, col, smoothstep(px, px*.25, minD));
    }
  }
  // glints that come and go on its points
  for (int i = 0; i < 3; i++){
    float f = float(i), ph = uT*.45 + f*.37, id = floor(ph), k = fract(ph);
    vec2 g = c + size*vec2(h1(id*3. + f) - .5, -.5*h1(id*7. + f) + .1)*.85;
    float a = pow(sin(k*PI), 6.)*step(1.4, uT);
    lay(acc, uH, flare((p - g)/(em*.55*(.4 + a*.6)))*a);
  }
  return acc;
}`;

const butterflies = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 1.6, uT);
  // a warm evening: soft light from above, moving as under leaves
  vec2 q = p/em;
  float shaft = fbm(vec2(q.x*.55 + q.y*.38 - uT*.03, 3. + uT*.04));
  shaft = smoothstep(.42, .8, shaft);
  float top = exp(-p.y/uRes.y*1.5);
  lay(acc, uM, (.13 + .5*shaft)*top*on);
  float b = fbm(q*.6 + vec2(uT*.03, -uT*.02));
  lay(acc, uS, smoothstep(.5, .85, b)*.3*on);
  // light around the name, where they gather
  vec2 d = (p - uNm.xy - uNm.zw*vec2(.8, .2))/em;
  lay(acc, uS, .28*exp(-dot(d, d)*.35)*on);
  float du = dust(p, .42, .05, 1.) + dust(p, .25, .08, 4.) + .6*dust(p, .16, .1, 6.);
  lay(acc, mix(uS, uD, .5), du*.8*on);
  return acc;
}`;

const starlight = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 2.2, uT);
  vec2 q = p/em;
  // a nebula that folds over itself
  vec2 w = vec2(fbm(q*.45 + uT*.018), fbm(q*.45 + 9. - uT*.014));
  float n = fbm(q*.55 + 2.4*w); float m = fbm(q*.9 - 2.*w + 4.);
  float band = exp(-pow((p.y/uRes.y - .42 - .22*sin(p.x/uRes.x*3.6 + .6))*2.4, 2.));
  lay(acc, uM, smoothstep(.34, .82, n)*(.25 + .75*band)*.72*on);
  lay(acc, uS, smoothstep(.5, .85, m)*band*.42*on);
  lay(acc, uG, smoothstep(.5, .75, fbm(q*1.5 + w*3.))*.35*on);
  // stars at three depths
  for (int i = 0; i < 4; i++){
    float f = float(i), s = .5 - f*.11;
    vec2 g = q/s + vec2(uT*.012*(4. - f), f*17.3);
    vec2 c = floor(g); vec2 r = h22(c + f*3.); if (r.x < .42) continue;
    vec2 dd = (fract(g) - .15 - .7*r)*s*em;
    float tw = .45 + .55*sin(uT*(.7 + r.y*2.) + r.x*50.);
    float lit = smoothstep(r.y*1.4, r.y*1.4 + .6, uT);
    float sz = .55 + 1.1*r.y*r.y*r.y;
    lay(acc, mix(uD, uS, r.y*.6), exp(-dot(dd, dd)/(sz*sz*(1.1 + em*.004)))*tw*lit);
  }
  // the large ones: some around the name and some on the way to the other end
  for (int i = 0; i < 11; i++){
    float f = float(i), a = h1(f + 2.6), b = h1(f + 8.2);
    vec2 g = f < 5. ? uNm.xy + uNm.zw*vec2(f < 1. ? 1.015 : f*.24 - .02, mod(f, 2.) < .5 ? -.04 : 1.12) : vec2(uRes.x*((f - 4.6)/6.6 + .05*a), uRes.y*(.1 + .72*b));
    float t = uT - .3 - f*.16, born = sat(t*2.); float tw = .55 + .45*sin(uT*(.7 + a*.7) + f*2.4);
    float sz = (f < 1. ? 1.5 : .45 + .75*a*a)*(.72 + .28*tw)*(1. + 1.4*exp(-pow((t - .35)*4., 2.)));
    vec2 v = (p - g)/em; float fl = flare(v/sz)*born*(.45 + .55*tw);
    lay(acc, mix(uS, uH, smoothstep(.2, .8, fl)), fl);
    lay(acc, uS, .3*exp(-length(v)/(.13*sz))*born*tw);
  }
  // a falling star now and then
  float ph = (uT - 2.6)/6.5, id = floor(ph), k = fract(ph)*6.5;
  if (ph > 0. && k < 1.3){
    vec2 a = vec2(uRes.x*(.25 + .7*h1(id + 2.)), -em*.2), dir = normalize(vec2(-1., .32 + .3*h1(id + 5.)));
    float hd = k*uRes.x*.55; vec2 v = p - a; float al = dot(v, dir), ac = abs(dot(v, vec2(-dir.y, dir.x)));
    float tail = sat(1. - (hd - al)/(em*3.2))*step(al, hd);
    float fade = sin(sat(k/1.3)*PI);
    lay(acc, uH, exp(-ac/(1. + .012*em*tail))*tail*tail*fade);
    lay(acc, uH, flare((v - dir*hd)/(em*.6))*fade);
  }
  return acc;
}`;

const comet = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm;
  float on = smoothstep(0., 1., uT);
  // the way: from under the left edge, below the name, up past its end
  float ex = min(uNm.x + uNm.z + max(em*.7, (uRes.x - uNm.x - uNm.z)*.42), uRes.x - em*.42);
  vec2 A = vec2(-em*.8, uNm.y + uNm.w*1.12), C = vec2(ex, max(em*.42, uNm.y - em*.02)), B = vec2(mix(A.x, C.x, .62), A.y + em*.12);
  float go = soft(uT/2.1); go = mix(go, out3(uT/2.1), .35);
  C.y += sin(uT*.5)*em*.03;
  // nearest point of the curve
  float bd = 1e9, bs = 0.; vec2 prev = A;
  for (int i = 1; i <= 26; i++){
    float s = float(i)/26.; vec2 n = mix(mix(A, B, s), mix(B, C, s), s);
    vec2 ab = n - prev; float k = sat(dot(p - prev, ab)/dot(ab, ab)); float d = length(p - prev - ab*k);
    if (d < bd){ bd = d; bs = s - (1. - k)/26.; } prev = n;
  }
  vec2 H = mix(mix(A, B, go), mix(B, C, go), go);
  vec2 cl = mix(mix(A, B, bs), mix(B, C, bs), bs), tn = normalize(mix(B - A, C - B, bs));
  float side = dot(p - cl, vec2(-tn.y, tn.x))/em;
  float back = go - bs;                         // how far behind the head
  // the sky it crosses
  float neb = fbm(p/em*.5 + vec2(uT*.03, 0.));
  lay(acc, uM, smoothstep(.4, .9, neb)*.3*on);
  float du = dust(p, .4, .0, 1.) + dust(p, .24, .0, 2.) + dust(p, .15, 0., 4.)*.7;
  lay(acc, uD, du*.6*on);
  if (back > 0.){
    float w = .035 + .62*pow(back, .8);
    float x = side/w;
    float flow = fbm(vec2(back*9. - uT*.75, x*2.2 + 3.)); float hair = vn(vec2(back*5. - uT*1.1, x*11. + 2.*flow));
    float body = exp(-x*x*2.2)*(.28 + .95*flow)*(.55 + .75*hair);
    float fade = pow(1. - sat(back/1.02), 1.15);
    lay(acc, uM, body*fade*1.5);
    float w2 = .02 + .17*back; float y = (side + .10*back)/w2;
    lay(acc, mix(uS, uH, .4*exp(-back*6.)), exp(-y*y*1.6)*(.5 + .7*hair)*pow(1. - sat(back), 1.7)*1.1);
    lay(acc, uH, exp(-abs(side)*em/(1. + .014*em))*exp(-back*5.));
  }
  // its head
  vec2 v = (p - H)/em; float pulse = 1. + .06*sin(uT*2.3);
  lay(acc, uS, .75*exp(-dot(v, v)*11.));
  float fl = flare(rot(-.2)*v/(1.7*pulse)); lay(acc, mix(uS, uH, smoothstep(.25, .8, fl)), fl*on);
  lay(acc, uH, exp(-abs(v.y)*80.)*exp(-abs(v.x)*1.1)*.5*on);
  // it arrives
  float ar = uT - 1.9; if (ar > 0.) lay(acc, uS, exp(-pow((length(v) - ar*2.6)*5., 2.))*exp(-ar*2.4)*.6);
  return acc;
}`;

const rays = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm;
  float up = out3((uT - .15)/2.6);
  // at the end of the name: its shadows go one way and the open light fills the rest of the header
  vec2 S = vec2(mix(uNm.x + uNm.z*.5, min(uNm.x + uNm.z - em*.1, uRes.x*.6), smoothstep(5., 9., uRes.x/em)), uNm.y + uNm.w*.80 + em*1.15*(1. - up));
  vec2 d = p - S; float len = max(length(d), 1.), r = len/em; vec2 n = d/len;
  // the letters stand in front of the sun and throw their shadows across the header
  float R = min(len, em*3.2), j = h2(p + fract(uT)*17.), occ = 0.;
  for (int i = 0; i < 36; i++) occ += letters(S + n*R*(float(i) + j)/36., 2.);
  float shadow = exp(-occ*R/36./em*4.2);
  shadow = mix(1., shadow, smoothstep(.1, .7, r)*.86);
  float reach = out3((uT - .3)/2.8)*(uRes.x/em + 1.);
  float a1 = vn(n*5.2 + vec2(uT*.05, 3.)), a2 = vn(n*15. - vec2(uT*.09, 0.)), a3 = vn(n*44. + vec2(0., uT*.14));
  float beam = smoothstep(.12, .85, a1*.62 + a2*.38)*(.25 + 1.15*a2)*(.45 + .85*a3)*1.75;
  float air = .72 + .56*fbm(p/em*.8 + vec2(-uT*.05, uT*.02));
  float fall = 1./(1. + r*.24);
  float I = beam*fall*shadow*air*smoothstep(reach, reach*.55, r)*(n.y > 0. ? mix(1., .6, sat(n.y*2.)) : 1.);
  float glow = (.95*exp(-r*.95) + .24/(1. + r*r*.12))*up*mix(1., shadow, .55);
  float soft_ = mix(1., .62, uLight);
  lay(acc, uM, sat(glow*.9 + I*.95)*soft_);
  lay(acc, uS, soft_*sat(I*I*1.25 + .6*exp(-r*1.5)*up*mix(1., shadow, .7)));
  lay(acc, uH, smoothstep(.6, 1.6, I + 1.35*exp(-r*1.7)*up)*.92*mix(1., shadow, .5));
  // the edge of the disc and the streak of the lens
  for (int i = 1; i < 3; i++){ float disc = r/(float(i)*1.05 - .15); lay(acc, uS, exp(-pow((disc - 1.)*(disc < 1. ? 9. : 26.), 2.))*(.3/float(i))*up*shadow*(1. - uLight)); }
  lay(acc, uS, exp(-abs(d.y)/(em*.03 + 1.))*exp(-abs(d.x)/(uRes.x*.28))*.5*up*shadow);
  // dust that shows where a beam passes
  float du = dust(p, .34, .05, 1.) + dust(p, .21, .07, 2.) + dust(p, .13, .09, 3.);
  lay(acc, uD, du*sat(I*2.2 + glow*.7));
  return acc;
}`;

const rings = `
mat3 mA, mB; vec3 oA, oB; float gId;
float torus(vec3 q, float R, float r){ vec2 k = vec2(length(q.xz) - R, q.y); return length(max(abs(k) - vec2(r*.35, r*.75), 0.)) - r*.38; }
float map(vec3 q){
  float a = torus(mA*(q - oA), .5, .10), b = torus(mB*(q - oB), .5, .10);
  vec3 g = mA*(q - oA) - vec3(0., 0., .635); g = abs(g);
  float gem = max(max(g.x + g.z*.9, g.y + g.z*.9)*.72 - .10, max(g.x, g.y) - .105);
  gId = a < b ? 0. : 1.; if (gem < min(a, b)) gId = 2.;
  return min(min(a, b), gem*.8);
}
mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rz(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 1.4, uT);
  float size = min(em*1.02, uRes.y*.62);
  vec2 c = vec2(min(uNm.x + uNm.z + size*.42, uRes.x - size*.62), max(uNm.y + uNm.w*.10, size*.5));
  float met = out3((uT - .2)/1.9), touch_ = uT - 1.75;
  // candle light, out of focus, and a slow veil
  float smoke = fbm(p/em*.55 + vec2(uT*.03, -uT*.02));
  lay(acc, uM, smoothstep(.38, .85, smoke)*.42*on);
  vec2 d = (p - c)/em; float r = length(d);
  lay(acc, uS, (.55*exp(-r*1.5) + .16*exp(-r*.35))*(.7 + .5*smoke)*met);
  float a = atan(d.y, d.x);
  lay(acc, uS, pow(vn(vec2(cos(a), sin(a))*5. + uT*.06), 3.)*.55*exp(-r*.35)*met);
  if (touch_ > 0.) lay(acc, uH, exp(-pow((r - touch_*2.8)*5., 2.))*exp(-touch_*1.9)*.7);
  float du = dust(p, .45, -.03, 1.) + dust(p, .27, -.05, 2.);
  lay(acc, uD, du*.7*on);
  vec2 s = (p - c)/size;
  float apart = 1. - met; vec2 b = abs(s) - vec2(1. + apart*3., .75);
  if (max(b.x, b.y) < 0.){
    float t0 = uT*.32;
    mA = rx(1.15 + .16*sin(t0))*rz(.35 + .1*sin(t0*.7))*ry(-.25 + apart*5.);
    mB = rx(1.95 + .14*cos(t0*.9))*rz(-.5 + .1*cos(t0*.8))*ry(.3 - apart*5.);
    oA = vec3(-.31 - apart*2.4, .02, 0.); oB = vec3(.31 + apart*2.4, -.02, 0.);
    vec3 ro = vec3(s.x*1.75, -s.y*1.75, -3.), rd = vec3(0, 0, 1);
    float t = 1.9, dd = 1.; vec3 q, near_; float minD = 1., px = 1.75/(size*uK);
    for (int i = 0; i < 60; i++){ q = ro + rd*t; dd = map(q); if (dd < minD){ minD = dd; near_ = q; } if (dd < .0015 || t > 4.3) break; t += dd*.85; }
    if (minD < px){
      q = near_; map(q); float id = gId; vec2 e = vec2(.002, 0.);
      vec3 n = normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx)));
      // the shadow of one on the other
      float sh = 1., k = .05; vec3 l = normalize(vec3(-.5, .75, -.45));
      for (int i = 0; i < 14; i++){ float m = map(q + n*.01 + l*k); sh = min(sh, 9.*m/k); k += clamp(m, .03, .12); }
      vec3 base = id < .5 ? uS : id < 1.5 ? mix(uM, uS, .12) : uH;
      vec3 col = metal(n, rd, base)*(.55 + .45*sat(sh));
      if (id > 1.5) { float fc = .5 + .5*sin(dot(n, vec3(9., 13., 7.)) + uT*1.5); col = mix(mix(uS, uG, .25), vec3(1), .3 + .7*fc); }
      lay(acc, col, smoothstep(px, px*.25, minD));
    }
    vec3 g3 = oA + vec3(0., 0., .635)*mA; vec2 g = vec2(g3.x, -g3.y)/1.75;
    float tw = met*(.35 + .65*pow(.5 + .5*sin(uT*1.1), 4.));
    lay(acc, uH, flare((s - g)*size/em/1.1)*tw);
  }
  return acc;
}`;

const heart = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 1., uT);
  float go = soft(uT/3.); go = mix(go, sat(uT/3.), .5)*1.001;
  vec2 hc = uNm.xy + uNm.zw*vec2(1., .5); hc = vec2(uC[uCn/2].x, uC[uCn/2].y);
  float beat = uT > 3. ? pow(max(0., sin((uT - 3.)*2.1)), 12.) + .55*pow(max(0., sin((uT - 3.)*2.1 - .55)), 12.) : 0.;
  // the air it warms
  float smoke = fbm(p/em*.6 + vec2(-uT*.04, uT*.02));
  lay(acc, uM, smoothstep(.35, .85, smoke)*.36*on);
  vec2 d = (p - hc)/em; float r = length(d);
  float lit = smoothstep(1.4, 2.8, uT);
  lay(acc, uM, mix(1., .55, uLight)*(.62*exp(-r*1.25) + .2*exp(-r*.3))*(.8 + .7*beat)*(.65 + .6*smoke)*lit);
  if (uT > 3.){ float k = mod(uT - 3. , 2.*PI/2.1); lay(acc, uS, exp(-pow((r - .35 - k*1.7)*4.5, 2.))*exp(-k*2.)*.4); }
  // a line written with light in the dark, long exposure
  vec4 l = line(p, go);
  float w = l.z*em, tail = l.y > go - .001 ? 1. : 1.;
  float fresh = exp(-(go - l.y)*7.)*(1. - smoothstep(2.6, 3.4, uT));
  float run = uT > 3. ? exp(-pow((l.y - fract((uT - 3.)*.2)*1.2 + .1)*16., 2.)) : 0.;
  float hot = sat(fresh + run + .35*beat);
  float g = exp(-l.x/(em*.055)), g2 = exp(-l.x/(em*.22));
  float strand = .72 + .28*sin(l.x/em*170. + l.y*60.);
  lay(acc, uM, g2*(.45 + .3*beat));
  lay(acc, mix(uM, uS, .6), g*(.8 + .2*beat));
  lay(acc, mix(uS, uH, .35 + .65*hot), smoothstep(w + 1., w - .6, l.x)*mix(strand, 1., hot));
  lay(acc, uH, smoothstep(w*.45 + .8, 0., l.x));
  // the point that draws it, and its sparks
  vec2 h = along(go); float pen = 1. - smoothstep(2.9, 3.3, uT);
  lay(acc, uH, flare((p - h)/(em*1.1))*pen);
  float sp = dust(p, .2, .12, 1.) + dust(p, .13, .16, 2.);
  lay(acc, uD, sp*(g2*1.4 + .5*exp(-length(p - h)/(em*.5))*pen + .25*exp(-r)));
  lay(acc, uS, dust(p, .42, -.04, 5.)*.7*on);
  return acc;
}`;

const laurel = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 1.6, uT);
  vec2 q = p/em;
  // sun through a tree
  float a = fbm(q*.7 + vec2(uT*.05, uT*.02)), b = fbm(q*1.3 - vec2(uT*.04, 0.) + 5.);
  float gap = smoothstep(.46, .72, a*.6 + b*.5);
  vec2 d = (p - vec2(uRes.x*.82, 0.))/uRes.x;
  lay(acc, uM, (.16 + .42*gap)*(.35 + .75*exp(-length(d)*2.))*on);
  lay(acc, uS, gap*exp(-length(d)*2.6)*.42*on);
  // the stems
  float grow = soft(uT/2.6);
  for (int k = 0; k < 2; k++){
    float bd = 1e5, bs = 0.;
    for (int i = 0; i < 17; i++){
      vec4 A = uC[k*18 + i], B = uC[k*18 + i + 1]; if (A.z > grow) break;
      vec2 ab = B.xy - A.xy; float t = min(sat(dot(p - A.xy, ab)/max(dot(ab, ab), .01)), sat((grow - A.z)/max(B.z - A.z, 1e-4)));
      float e = length(p - A.xy - ab*t); if (e < bd){ bd = e; bs = mix(A.z, B.z, t); }
    }
    float w = em*mix(.018, .005, bs) + .4;
    lay(acc, mix(uM, uS, .55), smoothstep(w + .8, w - .5, bd));
  }
  lay(acc, uD, (dust(p, .4, .04, 1.) + dust(p, .24, .06, 2.))*(.35 + gap)*on);
  return acc;
}`;

const signature = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float on = smoothstep(0., 1., uT);
  float go = sat(uT/2.7); go = go*go*(3. - 2.*go)*.6 + go*.4; go *= 1.001;
  // ink that opens in water behind it
  vec2 q = p/em; vec2 w1 = vec2(fbm(q*.6 + uT*.03), fbm(q*.6 + 7. - uT*.025));
  float ink = fbm(q*.8 + 2.6*w1);
  float front = smoothstep(.0, .35, go*1.25 - p.x/uRes.x + .1);
  lay(acc, uM, smoothstep(.42, .8, ink)*.55*front);
  lay(acc, uM, smoothstep(.04, .0, abs(ink - .52))*.16*front);
  // the stroke: a flat nib and gold leaf
  vec4 l = line(p, go);
  float w = l.z*em, d = l.x;
  float v = clamp(d/max(w, .5), 0., 1.)*sign(l.w);
  lay(acc, uG, exp(-max(d - w, 0.)/(em*.05))*.5);
  float lift = sqrt(max(0., 1. - v*v));
  float leaf = fbm(vec2(l.y*60., v*1.4)*1.3)*.5 + vn(p*.9)*.16;
  float sheen = pow(.5 + .5*sin(l.y*26. - uT*.9 + v*1.1 + leaf*3.), 4.);
  float wet = exp(-(go - l.y)*14.)*(1. - smoothstep(2.5, 3.4, uT));
  vec3 c = mix(mix(uS*mix(.45, .62, uLight), uS, .35 + .65*lift*leaf*1.6), mix(uS, vec3(1), .72), sat(sheen*.85 + wet));
  lay(acc, c, smoothstep(w + .7, w - .5, d));
  lay(acc, uS, exp(-max(d - w, 0.)/(em*.13))*.3*step(w, d));
  // the light of the pen
  vec2 h = along(go); float pen = 1. - smoothstep(2.6, 3.2, uT);
  lay(acc, uH, flare((p - h)/(em*.9))*pen);
  // a glint that runs along it
  float k = fract((uT - 3.)*.16)*1.25; if (uT > 3. && k < 1.) lay(acc, uH, flare((p - along(k))/(em*.8))*sin(k*PI));
  lay(acc, mix(uS, uD, .5), (dust(p, .36, .05, 2.) + dust(p, .2, .08, 3.))*(.35 + 1.2*exp(-d/(em*.35)))*front);
  return acc;
}`;

const confetti = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm;
  float hit = exp(-uT*1.6), on = smoothstep(0., 1.5, uT);
  // the lamps of a party, turning
  for (int i = 0; i < 5; i++){
    float f = float(i); vec2 L = vec2(uRes.x*(f + .5)/5., -em*.9);
    float a = sin(uT*(.32 + f*.05) + f*1.9)*.55; vec2 dir = vec2(sin(a), cos(a));
    vec2 v = p - L; float al = dot(v, dir), ac = abs(dot(v, vec2(-dir.y, dir.x)));
    float cone = smoothstep(.19, .02, ac/max(al, 1.))*exp(-al/(uRes.y*1.1));
    lay(acc, mod(f, 2.) < .5 ? uM : uS, cone*.62*(.6 + .7*fbm(p/em*.9 + uT*.06))*on);
  }
  for (int s = 0; s < 2; s++){
    vec2 v = (p - vec2(float(s)*uRes.x, uRes.y))/em; lay(acc, uH, exp(-dot(v, v)*.35)*hit*.9);
  }
  lay(acc, uD, (dust(p, .4, -.12, 1.) + dust(p, .24, -.18, 2.))*.7*on);
  return acc;
}`;

/* ---- the pieces ----------------------------------------------------------- */

/** `place` puts a corner of piece number `id`: it sets vUv (-1 to 1), vTone, vLit, vFade and vSoft and returns its place on the header. */
const pieceVert = (place: string) => `${COMMON}
out vec2 vUv; out vec4 vTone; flat out int vKind; out vec2 vP;
#define vMix vTone.x
#define vLit vTone.y
#define vFade vTone.z
#define vSoft vTone.w
vec2 corner(){ int v = gl_VertexID; return vec2((v & 1) == 0 ? -1. : 1., (v & 2) == 0 ? -1. : 1.); }
// turns a flat piece in the air
vec3 tumble(vec3 v, vec3 a){ v.yz = rot(a.x)*v.yz; v.xz = rot(a.y)*v.xz; v.xy = rot(a.z)*v.xy; return v; }
${place}
void main(){
  vUv = corner(); vKind = 0; vTone = vec4(0., 1., 1., 0.);
  vec2 p = place(float(gl_InstanceID), vUv); vP = p;
  gl_Position = vec4(p.x/uRes.x*2. - 1., 1. - p.y/uRes.y*2., 0., 1.);
}`;

const pieceFrag = (shape: string, grain = 1) => `${COMMON}
in vec2 vUv; in vec4 vTone; flat in int vKind; in vec2 vP; out vec4 o;
${shape}
void main(){
  vec4 c = shape(vUv);                       // colour and how much it covers
  c.a *= vTone.z; if (c.a < .003) discard;
  c.a *= 1. - .45*smoothstep(.05, .5, letters(vP, 3.))*${grain.toFixed(1)};
  o = finish(vec4(c.rgb*c.a, c.a), vP, ${grain ? '.6' : '1.'}, ${grain.toFixed(1)});
}`;

const lit = `vec3 tone(float m, float l){ vec3 b = mix(uM, uS, m); return l < 1. ? mix(b*mix(.22, .5, uLight), b, l) : mix(b, vec3(1), sat(l - 1.)); }`;

/** Fourteen of them fly in the scene of light and seven, of lines, in the quiet one. */
const flock = {
  count: () => 28,
  vert: pieceVert(`
vec2 path(float n, float t){
  if (n < 3.){
    // these three belong to the name: they come from afar and stay, with a short flight now and then
    vec2 at = n < .5 ? vec2(min(uNm.x + uNm.z + uEm*.05, uRes.x - uEm*.34), uNm.y + uNm.w*.03) : n < 1.5 ? vec2(uNm.x + uNm.z*.70, uNm.y - uEm*.02) : vec2(uNm.x + uNm.z*.05, uNm.y + uNm.w*1.0);
    float k = out3((t - n*.45)/2.8), far = 1. - k;
    vec2 from = n < .5 ? vec2(uEm*3., -uEm*1.6) : n < 1.5 ? vec2(-uEm*3.4, -uEm*1.4) : vec2(-uEm*2., uEm*1.2);
    vec2 q = at + from*far + uEm*vec2(sin(k*5.)*.5, -sin(k*PI)*.55)*far;
    float hop = pow(max(0., sin(t*.42 + n*2.1)), 10.)*step(4., t);
    return q + uEm*hop*vec2(.34*sin(t*1.7 + n), -.22);
  }
  float a = h1(n + .3), b = h1(n + 5.1), c = h1(n + 9.7);
  float span = uRes.x + uEm*2.4, v = uEm*(.28 + .3*a);
  float dir = b > .5 ? 1. : -1.;
  float x = mod(c*span + dir*v*t, span) - uEm*1.2;
  float y = uRes.y*(.08 + .84*fract(n*.618)) + uEm*(.28*sin(t*(.6 + a*.5) + n*2.) + .12*sin(t*1.9 + n));
  return vec2(x, y);
}
vec2 place(float id, vec2 uv){
  float n = floor(id/2.), side = mod(id, 2.)*2. - 1.;
  float big = n < .5 ? .62 : n < 1.5 ? .36 : n < 2.5 ? .42 : mix(.16, .42, pow(h1(n + 2.), 1.6));
  vec2 c = path(n, uT), e = path(n, uT + .08) - c;
  float sp = length(e)/uEm*12.5;                        // letters a second
  float calm_ = n < 3. ? smoothstep(.9, .12, sp) : 0.;
  float flap = mix(.5 + .62*sin(uT*(13. + 3.*h1(n)) + n*3.), .42 + .42*sin(uT*1.7 + n*2.), calm_);
  float head = n < .5 ? .32 : n < 1.5 ? -.38 : -.24;
  float hd = mix(clamp(e.x/uEm*6., -1.1, 1.1), head, calm_);
  // each wing is a card hinged on the body
  vec3 v = vec3((uv.x*.5 + .5)*side, uv.y*.62, 0.);
  v.xz = rot(-flap*side)*v.xz;
  v = tumble(v, vec3(.55 - .25*calm_, 0., 0.));
  v.xy = rot(hd)*v.xy;
  float persp = 1./(1.6 + v.z*.45)*1.6;
  vUv = vec2(uv.x*.5 + .5, uv.y*.5 + .5);
  vMix = h1(n + 4.); vLit = .62 + .75*abs(cos(flap)) - .22*side*sin(hd + .4);
  float off = n < 3. ? 0. : 1. - smoothstep(.1, .3, big);
  vSoft = off*2.2; vFade = (n < 3. ? smoothstep(n*.45, n*.45 + .5, uT) : smoothstep(.6 + h1(n)*2., 1.8 + h1(n)*2., uT)*mix(.95, .5, off));
  return c + v.xy*persp*big*uEm;
}`),
  frag: pieceFrag(`${lit}
vec4 shape(vec2 uv){
  vec4 t = textureLod(uWing, uv, vTone.w); if (vTone.w < .01) t = texture(uWing, uv);
  float a = t.a; vec3 k = t.rgb/max(a, .01);
  float m = sat(k.r + (vTone.x - .5)*.7);
  return vec4(tone(m, vTone.y*(.35 + 1.1*k.g)), a);
}`),
};

/* the same butterflies, drawn with one line: the background fills them, so that what is behind doesn't cross them */
const outlined = {
  ...flock,
  count: () => 14,
  vert: flock.vert.replace('mix(.95, .5, off)', '1.'),
  frag: pieceFrag(`
vec4 shape(vec2 uv){
  vec4 t = texture(uWing, uv); float line = t.r/max(t.a, .01);
  return vec4(mix(uG, vTone.x > .5 ? uS : uM, line), t.a);
}`, 0),
};

const leaves = {
  count: () => 92,
  vert: pieceVert(`
vec2 place(float id, vec2 uv){
  if (id > 83.5){
    // a few that the wind takes
    float n = id - 84., a = h1(n + 1.), b = h1(n + 4.), t = uT - 2.5 - n*.9, sp = .13 + .08*a, k = fract(t*sp*.5 + b);
    vec2 c = vec2(uRes.x*(1.05 - k*1.2 + .25*a), uRes.y*(-.12 + 1.25*fract(k + b*.3)) + uEm*.2*sin(t*1.3 + n));
    vec3 v = tumble(vec3(uv*vec2(.5, .21), 0.), vec3(t*1.4 + n, t*1.1, t*.6 + n));
    vMix = step(.6, b); vLit = .75 + .5*cos(t*1.4 + n); vFade = smoothstep(0., 1.5, t)*.85; vSoft = .12;
    return c + v.xy*uEm*(.2 + .1*b);
  }
  float br = mod(id, 2.), n = floor(id/2.), s = (n + .6)/42.;
  int base = br < .5 ? 0 : 18; float f = s*17.; int i = int(f); float k = fract(f);
  vec4 A = uC[base + i], B = uC[base + min(i + 1, 17)];
  vec2 c = mix(A.xy, B.xy, k), tn = normalize(B.xy - A.xy);
  float side = mod(n, 2.)*2. - 1.;
  float born = s*2.6*.92 + .15, g = sat((uT - born)/.9); g = 1. - pow(1. - g, 3.)*cos(g*7.);
  float wind = sin(uT*1.25 + s*7. + br*2.)*.5 + sin(uT*.6 + c.x/uEm*.8)*.6;
  float an = atan(tn.y, tn.x) + side*mix(.95, .42, s) + wind*.09;
  float len = uEm*mix(.36, .19, s)*(.85 + .3*h1(id))*g;
  vec3 v = vec3((uv.x*.5 + .5), uv.y*.24, 0.);
  float roll = side*(.35 + .25*sin(uT*.9 + n)) + wind*.3;
  v.z += .22*v.x*v.x; v.yz = rot(roll)*v.yz;
  vMix = mod(n, 5.) < 1.5 ? .95 : .12 + .2*h1(id + 3.); vLit = .78 + .42*sin(roll*2. + side) + .2*h1(id);
  vFade = step(.01, g); vSoft = .06;
  return c + rot(an)*v.xy*len;
}`),
  frag: pieceFrag(`${lit}
vec4 shape(vec2 uv){
  float x = uv.x*.5 + .5; float w = pow(sin(PI*pow(x, .72)), .85)*.94 + .001;
  float y = uv.y/w; float px = max(fwidth(uv.y), .01);
  float a = smoothstep(1. + px/w, 1. - px/w - vTone.w, abs(y))*smoothstep(0., .03, x)*smoothstep(1., .97, x);
  float rib = exp(-abs(uv.y)*22.), vein = pow(.5 + .5*sin((x*1.0 - abs(uv.y)*.55)*46.), 5.);
  float l = vTone.y*(uv.y > 0. ? 1.12 : .72) + rib*.35 - vein*.14 + .25*x;
  return vec4(tone(vTone.x, l), a);
}`),
};

const paper = {
  count: (w: number, h: number, em: number) => Math.round(Math.min(230, Math.max(70, (w * h) / (em * em) * 5))),
  vert: pieceVert(`
vec2 place(float id, vec2 uv){
  float a = h1(id + .7), b = h1(id + 3.3), c = h1(id + 8.1), d = h1(id + 12.9);
  float z = pow(d, 1.5), size = uEm*mix(.075, .2, z);
  float g = uEm*(.34 + .3*z);                                    // how fast it falls once it is open
  float t = uT - .25 - a*.35; vec2 p;
  // two cannons throw it; the air stops it and it comes down turning
  float left = step(.5, b);
  vec2 v0 = vec2((left > .5 ? 1. : -1.)*uRes.x*(.12 + .92*c), -uRes.y*(1.05 + .95*a));
  vec2 from = vec2(left > .5 ? -uEm*.1 : uRes.x + uEm*.1, uRes.y*1.02);
  float k = 1. - exp(-max(t, 0.)*1.9);
  p = from + v0*k + vec2(0., g*max(t - .25, 0.));
  p.x += uEm*.16*sin(t*(1.1 + b) + id)*k;
  // what left through the foot comes in again from the top, for as long as the page is open
  float H = uRes.y + uEm*.8, over = floor((p.y + uEm*.4)/H);
  if (t > .9 && over > 0.){ p.y -= over*H; p.x = mod(p.x + over*uRes.x*.37, uRes.x); }
  float keep = t > .9 && over > 0. ? step(a, .55) : 1.;           // and fewer of them
  vec3 an = vec3(uT*(2.2 + 3.*b) + id, uT*(1.4 + 2.6*c) + id*2., id + uT*(a - .5));
  vKind = d > .93 ? 2 : c > .72 ? 1 : 0;
  vec2 sh = vKind == 2 ? vec2(1.9, .55) : vKind == 1 ? vec2(.55) : vec2(.42, .8);
  if (vKind == 2) an = vec3(uT*.9 + id, .5*sin(uT + id), id + .5*sin(uT*.8));
  vec3 q = tumble(vec3(uv*sh, 0.), an);
  vec3 nn = tumble(vec3(0., 0., 1.), an);
  vMix = step(.5, fract(id*.618)); vLit = .5 + .62*abs(nn.z) + 1.1*pow(abs(dot(nn, normalize(vec3(-.4, -.6, .7)))), 14.);
  vSoft = z > .8 ? .35*(z - .8)*5. : z < .12 ? .25 : .03; vFade = step(0., t)*keep*mix(.7, 1., z);
  return p + q.xy*size*(1. + q.z*.12);
}`),
  frag: pieceFrag(`${lit}
vec4 shape(vec2 uv){
  float s = max(vTone.w, .02), a;
  if (vKind == 1) a = smoothstep(1., 1. - s - fwidth(length(uv)), length(uv));
  else if (vKind == 2){ float y = uv.y - .55*sin(uv.x*7.); a = smoothstep(.3, .22 - s, abs(y))*smoothstep(1., .9, abs(uv.x)); }
  else { vec2 e = smoothstep(vec2(1.), vec2(1. - s) - fwidth(uv), abs(uv)); a = e.x*e.y; }
  float l = vTone.y + (vKind == 2 ? .35*cos(uv.x*7.) : .12*uv.x);
  return vec4(tone(vTone.x, l), a);
}`),
};

const bokeh = {
  count: (w: number, h: number, em: number) => Math.round(Math.min(44, Math.max(12, w / em * 2.6))),
  vert: pieceVert(`
vec2 place(float id, vec2 uv){
  float a = h1(id + .2), b = h1(id + 6.), c = h1(id + 11.);
  vec2 p = vec2(uRes.x*fract(a + uT*.004*(b - .5)), uRes.y*(.02 + .96*b) + uEm*.12*sin(uT*.3 + id));
  float tw = .55 + .45*sin(uT*(.35 + c*.6) + id*3.);
  vMix = step(.45, c); vFade = tw*mix(.10, .34, h1(id + 2.))*smoothstep(a*1.5, a*1.5 + 1.2, uT); vLit = 1.15;
  return p + uv*uEm*mix(.08, .42, c*c);
}`),
  frag: pieceFrag(`${lit}
vec4 shape(vec2 uv){
  float r = length(uv);
  return vec4(tone(vTone.x, vTone.y), smoothstep(1., .9, r)*(.62 + .38*smoothstep(.6, .95, r)));
}`),
};

export interface Pieces {
  count: (w: number, h: number, em: number) => number;
  vert: string;
  frag: string;
}
export interface Scene {
  ground: string;
  pieces?: Pieces;
  /** Clean strokes, without glow or grain: it is drawn with every pixel of the screen. */
  flat?: boolean;
  /** Seconds until its entrance is over; a still picture shows it a little later. */
  settled: number;
}
export type SceneId = Exclude<HeaderId, 'none'>;

export const VERT = GROUND_VERT;
const quiet = Object.fromEntries(Object.entries(LINES).map(([id, [scene, settled]]) => [id, { ground: ground(FLAT + scene, 1, 0), settled, flat: true, ...(id === 'flutter' ? { pieces: outlined } : {}) }])) as Record<keyof typeof LINES, Scene>;

const xmas = Object.fromEntries(Object.entries(XMAS).map(([id, [scene, settled]]) => [id, { ground: ground(FLAT + FROST + scene, 1, 0), settled, flat: true }])) as Record<keyof typeof XMAS, Scene>;

export const SCENES: Record<SceneId, Scene> = {
  ...quiet,
  ...xmas,
  orbit: { ground: ground(orbit), settled: 3.4 },
  crown: { ground: ground(crown), settled: 3.6 },
  butterflies: { ground: ground(butterflies, 0.6), pieces: flock, settled: 4.4 },
  starlight: { ground: ground(starlight), settled: 2.5 },
  comet: { ground: ground(comet), settled: 3.4 },
  rays: { ground: ground(rays), settled: 4 },
  rings: { ground: ground(rings, 0.6), pieces: bokeh, settled: 3.6 },
  heart: { ground: ground(heart), settled: 3.6 },
  laurel: { ground: ground(laurel, 0.6), pieces: leaves, settled: 3.8 },
  signature: { ground: ground(signature), settled: 3.5 },
  confetti: { ground: ground(confetti, 0.6), pieces: paper, settled: 3.2 },
};
