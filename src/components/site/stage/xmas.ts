/*
 * The Christmas scenes: clean strokes in flat colours, like the ones in
 * lines.ts, whose helpers they use. The colours are always those of the
 * gallery, so with red and green it is Christmas and with any others, winter.
 */

/** What several of them share. */
export const FROST = `
// a snowflake of six arms, in one line: four kinds
float flake(vec2 v, float R, float kind){
  float s = PI/3., r = length(v), a = abs(mod(atan(v.y, v.x) + s*.5, s) - s*.5);
  vec2 q = r*vec2(cos(a), sin(a)), k = R*vec2(.5, .866);
  float d = seg(q, vec2(0), vec2(R, 0.));
  d = min(d, seg(q, vec2(R*.6, 0.), vec2(R*.6, 0.) + k*.30));
  if (kind < .5) d = min(d, seg(q, vec2(R*.32, 0.), vec2(R*.32, 0.) + k*.20));
  else if (kind < 1.5) d = min(d, abs(dot(q, vec2(.866, .5)) - R*.30));
  else if (kind < 2.5) d = min(min(d, seg(q, vec2(R*.8, 0.), vec2(R*.8, 0.) + k*.17)), abs(r - R*.2));
  else d = min(d, max(length(q - vec2(R*1.02, 0.)) - R*.05, 0.));
  return d;
}
// how high a rope hangs, x in spans: 0 at its nails and 1 in the middle
float sag(float u){ return 4.*u*(1. - u); }
// dots of snow that go down, some nearer than others
float snowdots(vec2 p, float n, float seed, float from){
  float c = 0.;
  for (int i = 0; i < 40; i++){
    float f = float(i); if (f >= n) break;
    float a = h1(f + seed), b = h1(f*1.7 + seed + 3.), r = uEm*(.012 + .026*b*b), H = uRes.y + r*4.;
    float y = a*H + uT*uEm*(.10 + .22*b) - H*(1. - out3((uT - from - .5*b)/2.4)), lap = floor(y/H);
    vec2 g = vec2(uRes.x*fract((f + .5*b)/n + lap*.37) + uEm*.10*sin(uT*(.4 + .4*a) + f*2.), y - lap*H - r*2.);
    c = max(c, cover(length(p - g) - r)*step(0., lap*H + H));
  }
  return c;
}
`;

const snowfall = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float n = clamp(floor(uRes.x/em*1.15) + 5., 9., 20.);
  lay(acc, uM, snowdots(p, n*1.7, 2.3, .1));
  for (int i = 0; i < 20; i++){
    float f = float(i); if (f >= n) break;
    float a = h1(f + 1.9), b = h1(f*1.3 + 5.1), R = em*(.09 + .27*b*b), H = uRes.y + R*2.6;
    float y = fract(f*.618 + .2*a)*H + uT*em*(.07 + .13*b) - H*(1. - out3((uT - .1 - .6*a)/2.6)), lap = floor(y/H);
    vec2 g = vec2(uRes.x*fract((f + .2 + .6*a)/n + lap*.31) + em*.14*sin(uT*(.3 + .2*a) + f*2.4), y - lap*H - R*1.3);
    vec2 v = p - g; if (dot(v, v) > R*R*1.3) continue;
    v = rot(uT*(.1 + .16*a)*(mod(f, 2.) < .5 ? 1. : -1.) + f)*v;
    lay(acc, mod(f, 3.) < 1.5 ? uM : uS, cover(flake(v, R, floor(4.*h1(f + 9.4))) - w*mix(.32, .52, b)));
  }
  return acc;
}`;

const lights = `
// one rope of bulbs, from nail to nail
void rope(inout vec4 acc, vec2 p, float top, float span, float shift, float deep, float R, float from, float first){
  if (p.x < first - R*2.) return;
  float w = wid(), x = p.x + shift, u = fract(x/span), at = go(from, 2.2)*(uRes.x + span);
  float y = top + deep*sag(u) , dy = deep*4.*(1. - 2.*u)/span;
  lay(acc, uM, cover(abs(p.y - y)/sqrt(1. + dy*dy) - w*.45)*step(p.x, at)*step(first, p.x));
  float gap = span/6., id0 = floor(x/gap);
  for (int i = -1; i < 2; i++){
    float id = id0 + float(i), bx = (id + .5)*gap, bu = fract(bx/span), sx = bx - shift; if (sx > at || sx < first) continue;
    float lit0 = sin(uT*1.15 - id*2.0944), on = smoothstep(-.1, .35, lit0);
    float tilt = .32*(1. - 2.*bu) + .06*sin(uT*1.1 + id*1.7), size = pop(from + 2.2*sat(sx/(uRes.x + span)) + .15); if (size < .02) continue;
    vec2 v = rot(tilt)*(p - vec2(sx, top + deep*sag(bu)))/size; float r = R;
    // the cap, and a bulb that ends in a point
    vec2 q = v - vec2(0., r*1.32); float k = q.y > 0. ? 1. - .52*pow(sat(q.y/(r*1.25)), 1.5) : 1.;
    float d = (length(vec2(q.x/(r*.62*k), q.y/(q.y > 0. ? r*1.25 : r*.8))) - 1.)*r*.55;
    vec3 c = mod(id, 2.) < .5 ? uS : uM;
    lay(acc, uM, cover(max(abs(v.x) - r*.30, abs(v.y - r*.30) - r*.26)));
    lay(acc, uG, cover(d)); lay(acc, c, cover(d)*on); lay(acc, c, cover(d)*(1. - cover(d + w*.95)));
    // short strokes around the ones that are lit
    float a = atan(q.x, q.y), m = clamp(floor(a/.5 + .5), -3., 3.); vec2 e = rot(-m*.5)*q;
    lay(acc, c, cover(max(abs(e.x) - w*.4, abs(e.y - r*2.0) - r*.26*on))*on*smoothstep(.2, .9, lit0));
  }
}
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; float wide = smoothstep(4., 7., uRes.x/em);
  float n = max(floor(uRes.x/(em*2.3) + .5), 2.), span = uRes.x/n, R = min(em*.115, uNm.y*.17);
  rope(acc, p, -R*.4, span, span*.5, min(em*.34, uNm.y*.42), R, .1, -1e4);
  // another one, further down, where there are no letters, and clear of the small words
  if (wide > .5){
    float x0 = uNm.x + uNm.z + em*.35, s2 = (uRes.x - x0)/max(floor((uRes.x - x0)/(em*2.8) + .5), 1.); vec4 far = vec4(0);
    if (uRes.x - x0 > em*1.6) rope(far, p, min(uRes.y*.30, uNm.y + uNm.w - em*.19 - R*4.), s2, -x0, em*.44, R*1.25, .7, x0);
    acc += far*(1. - acc.a);
  }
  return acc;
}`;

const xmastree = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); lay(acc, uM, snowdots(p, clamp(uRes.x/em*1.4, 9., 20.), 6.1, 1.8)*.75);
  float g = go(0., 3.)*1.001; vec4 l = line(p, g);
  lay(acc, uM, cover(l.x - max(l.z*em, w*.55)));
  vec2 tip = uC[uCn - 1].xy; float tall = uNm.y + uNm.w + em*.08 - tip.y;
  // small balls on the stroke, and the star of the site where it ends
  for (int i = 0; i < 9; i++){
    float f = float(i), y = tip.y + tall*(.90 - f*.088); vec2 b = tip;
    for (int j = uCn - 2; j >= 0; j--) if (uC[j].y >= y){ b = mix(uC[j].xy, uC[j + 1].xy, sat((uC[j].y - y)/max(uC[j].y - uC[j + 1].y, .01))); break; }
    float r = em*(.052 - .0032*f)*pop(1.7 + f*.17); if (r < .3) continue;
    bool full = mod(f, 2.) < .5; float d = length(p - b) - r;
    if (!full) lay(acc, uG, cover(d));
    lay(acc, uS, full ? cover(d) : cover(d)*(1. - cover(d + w)));
  }
  float s = em*.27*pop(2.9)*(1. + .05*sin(uT*1.3)); if (s > .3) lay(acc, uS, cover(burst(rot(.12*sin(uT*.5))*(p - tip), s)));
  if (uT < 2.9) lay(acc, uS, cover(burst(p - along(g), em*.12)));
  return acc;
}`;

const ornaments = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float n = clamp(floor(uRes.x/em*.95 + .5), 5., 13.);
  for (int i = 0; i < 13; i++){
    float f = float(i); if (f >= n) break;
    float a = h1(f + 4.4), b = h1(f*1.9 + 1.2), x = uRes.x*(f + .5 + .3*(a - .5))/n, R = em*(.15 + .15*b);
    // short over the name, long where it is free
    float free = step(uNm.x + uNm.z + R + em*.1, x); if (free < .5) R = min(R, uNm.y*.21);
    float L = free > .5 ? min(uRes.y*(.16 + .5*fract(f*.618 + .1)), uNm.y + uNm.w - R*2.1) : max(uNm.y*(.12 + .42*fract(f*.618)), 2.);
    float in_ = out3((uT - .1 - f*.09)/1.1), t = max(uT - .9 - f*.09, 0.);
    float swing = .035*sin(uT*.8 + f*1.7) + .16*exp(-t*1.1)*sin(t*4.2 + f)*in_;
    vec2 v = rot(swing)*(p - vec2(x, -(1. - in_)*(L + R*3.))); if (abs(v.x) > R*1.5) continue;
    vec3 c = mod(f, 3.) < 1.5 ? uM : uS, o = mod(f, 3.) < 1.5 ? uS : uM;
    lay(acc, uM, cover(max(abs(v.x) - w*.32, v.y - L)));
    vec2 q = v - vec2(0., L + R*1.32); float r = length(q), d = r - R, kind = mod(f, 5.);
    lay(acc, c, stroke(length(q + vec2(0., R*1.27)) - R*.11, w*.8));
    lay(acc, c, cover(max(abs(q.x) - R*.2, abs(q.y + R*1.04) - R*.13)));
    if (kind == 3.){ // a long one, like a drop
      vec2 z = q - vec2(0., R*.15); float y = z.y/R; float g = y < 0. ? mix(1., .25, pow(sat(-y/1.15), 1.6)) : mix(1., .02, pow(sat(y/1.55), .8));
      d = max(abs(z.x) - R*.62*g, max(-y - 1.15, y - 1.55)*R)*.8;
    }
    float in2 = cover(d), edge = in2*(1. - cover(d + w*1.1));
    bool full = kind == 0. || kind == 3.;
    lay(acc, full ? c : uG, in2);
    if (kind == 0.){ lay(acc, uG, in2*stroke(q.y + R*.24, w*1.2)); lay(acc, uG, in2*stroke(q.y - R*.24, w*1.2)); lay(acc, uG, cover(max(abs(q.y - R*.0) + abs(mod(q.x + R*.17, R*.34) - R*.17) - R*.12, d))); }
    else if (kind == 1.){ float s = spark(q, R*.72); lay(acc, o, cover(s)); }
    else if (kind == 2.){ float s = q.y/R*2.6 + .35*cos(q.x/R*1.4); lay(acc, c, in2*(1. - smoothstep(.22, .22 + 2.6/(R*uK), abs(fract(s) - .5)))); }
    else if (kind == 4.) lay(acc, c, cover(flake(q, R*.68, 0.) - w*.38));
    if (!full) lay(acc, c, edge);
  }
  return acc;
}`;

const pinegarland = `
// a branch of pine that hangs from nail to nail
void branch(inout vec4 acc, vec2 p, float top, float span, float shift, float deep, float len, float from, float first){
  if (p.x < first - len) return;
  float w = wid(), x = p.x + shift, at = go(from, 2.4)*(uRes.x + span) , gap = max(len*.115, w*2.1), id0 = floor(x/gap);
  float best = 1e5;
  for (int i = -7; i < 8; i++){
    float id = id0 + float(i), bx = id*gap, u = fract(bx/span), sx = bx - shift; if (sx > at || sx < first - 1.) continue;
    vec2 o = vec2(sx, top + deep*sag(u)), tg = normalize(vec2(1., deep*4.*(1. - 2.*u)/span));
    float grow = out3((at - sx)/(span*.4)), L = len*(.72 + .28*h1(id))*grow, side = mod(id, 2.) < .5 ? 1. : -1.;
    vec2 dir = rot(side*(.72 + .3*h1(id + 3.)) + .05*sin(uT*.9 + id*.35))*tg;
    best = min(best, seg(p, o, o + dir*L));
  }
  float u = fract(x/span), dy = deep*4.*(1. - 2.*u)/span;
  best = min(best, max(abs(p.y - top - deep*sag(u))/sqrt(1. + dy*dy) - w*.2, max(p.x - at, first - p.x)));
  lay(acc, uM, cover(best - w*.42));
  // berries, in threes
  float bg = span/4., k = floor(x/bg + .5), sx = k*bg - shift, bu = fract(k*.25);
  float r = len*.17*pop(from + 2.4*sat(sx/(uRes.x + span)) + .4); if (r < .3) return;
  vec2 v = p - vec2(sx, top + deep*sag(bu));
  for (int i = 0; i < 3; i++){
    float a = 2.0944*float(i) + k, d = length(v - r*1.12*vec2(sin(a), cos(a))) - r;
    lay(acc, uG, cover(d - w)); lay(acc, uS, cover(d)); lay(acc, uG, cover(length(v - r*1.12*vec2(sin(a), cos(a)) + r*.3) - r*.2));
  }
}
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, wide = smoothstep(4., 7., uRes.x/em);
  float n = max(floor(uRes.x/(em*3.1) + .5), 1.), span = uRes.x/n, len = min(em*.27, uNm.y*.34);
  if (wide > .5){
    float x0 = uNm.x + uNm.z + em*.4, s2 = (uRes.x - x0)/max(floor((uRes.x - x0)/(em*3.4) + .5), 1.);
    if (uRes.x - x0 > em*1.6) branch(acc, p, uRes.y*.30, s2, -x0, em*.5, len*1.2, .8, x0);
  }
  branch(acc, p, len*.1, span, span*.5, min(em*.42, uNm.y*.42), len, .1, -1e4);
  return acc;
}`;

const northstar = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float wide = smoothstep(4., 7., uRes.x/em);
  // on a wide header it takes the room that the name leaves
  float far = uNm.x + uNm.z, Sw = min(min(em*.95, uRes.y*.32), (uRes.x - far)*.42);
  vec2 c = vec2(mix(uRes.x - em*.95, min(max(uRes.x*.74, far + Sw*1.15), uRes.x - Sw*1.1), wide), mix(max(uNm.y*.62, em*.42), uRes.y*.36, wide));
  float S = mix(min(em*.62, uNm.y*.72), Sw, wide), g = pop(.5), beat = 1. + .03*sin(uT*1.1);
  vec2 v = p - c; float r = length(v), an = atan(v.y, v.x);
  // fine rays that open around it, long and short by turns
  float N = 32., id = floor(an/(2.*PI)*N + .5), ra = id*2.*PI/N, along_ = dot(v, vec2(cos(ra), sin(ra))), side = dot(v, vec2(-sin(ra), cos(ra)));
  float od = mod(id, 2.), from = S*(od < .5 ? 1.12 : .74), L = (od < .5 ? uRes.x : S*(.5 + .12*sin(uT*.9 + id*2.)))*out3((uT - .9)/1.8);
  if (mod(id, 8.) > .5) lay(acc, uM, cover(max(abs(side) - w*(od < .5 ? .32 : .45), max(from - along_, along_ - from - L)))*(od < .5 ? .6 : 1.));
  // the sky turns around it
  for (int i = 1; i < 7; i++){
    float f = float(i), R = S*(1.25 + f*.62 + f*f*.07), a = an + uT*.03*(mod(f, 2.) < .5 ? 1. : -1.) + f*1.3, dash = fract(a/(2.*PI)*(2. + mod(f, 3.)));
    lay(acc, uS, stroke(r - R, w*.7)*step(dash, .3*go(1.2 + f*.12, 1.6)));
    float b = -f*1.3 - uT*.03*(mod(f, 2.) < .5 ? 1. : -1.); vec2 e = c + R*vec2(cos(b), sin(b)); lay(acc, uS, cover(length(p - e) - em*.024*pop(1.6 + f*.1)));
  }
  // the star: the lower point reaches the foot
  float drop = mix(uNm.y + uNm.w*.92 - c.y, max(S*1.1, min((uRes.y - c.y)*.86, uNm.y + uNm.w + em*.1 - c.y)), wide)*out3((uT - .8)/1.6); vec2 q = v/max(g*beat, .01);
  if (g > .02){
    float air = burst(q, S*1.12); lay(acc, uG, cover(air));
    lay(acc, uS, cover(max(abs(v.x) - S*.075*(1. - v.y/max(drop, 1.)), max(-v.y, v.y - drop))));
    lay(acc, uS, cover(burst(q, S)));
    lay(acc, uG, cover(burst(q, S*.36)));
  }
  for (int i = 0; i < 9; i++){
    float f = float(i); vec2 o = vec2(uRes.x*(f + .3 + .4*h1(f + 2.))/9., uRes.y*(.08 + .8*fract(f*.618 + .15))); if (length(o - c) < S*1.5) continue;
    float s = em*(.045 + .07*h1(f + 5.))*pop(1.2 + f*.1)*(.75 + .25*sin(uT + f*2.)); if (s > .3) lay(acc, mod(f, 2.) < .5 ? uS : uM, cover(spark(p - o, s)));
  }
  return acc;
}`;

const pines = `
float hill(float x, float k){ return uEm*(.10*sin(x/uEm*.42 + k*2.1) + .05*sin(x/uEm*.9 + k*5.)); }
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(), wide = smoothstep(4., 7., uRes.x/em);
  // the snow lies between the name and the small words, as the horizon of the site
  float hy = uNm.y + uNm.w + em*mix(.18, .13, wide), rise = go(0., 1.6);
  float x0 = uNm.x + uNm.z + em*.3, room = uRes.x - x0;
  float mr = min(min(em*.36, uNm.y*mix(.42, 2., wide)), mix(em, room*.2, wide)); vec2 m = vec2(mix(uRes.x - mr*1.7, min(x0 + max(em*.7, room*.18), uRes.x - mr*1.4), wide), mr*1.3);
  // it comes up from under the snow, once its line has passed
  m.y = mix(hy + mr*1.6, m.y, out3((uT - .9)/1.9));
  // the moon, thin on one side
  float a = length(p - m) - mr, b = length(p - m - mr*vec2(.42, -.2)) - mr*.86; lay(acc, uS, cover(max(a, -b)));
  m.y = mr*1.3;
  lay(acc, uM, snowdots(p, clamp(uRes.x/em*2.4, 14., 34.), 8.2, .6));
  // two rows on the same ground, in the room that the name leaves: none stands behind its letters
  float n = clamp(floor(room/(em*.58)), 1., 12.);
  for (int k = 0; k < 2; k++) for (int i = 0; i < 12; i++){
    if (float(i) >= n) break;
    float near = float(k), f = float(i) + near*15., x = x0 + room*(float(i) + .22 + .5*near + .2*h1(f + 3.))/n;
    float T = em*(k == 0 ? .42 + .2*h1(f + 6.) : .7 + .7*h1(f + 6.)*h1(f + 6.));
    // under the moon they are short
    T = min(T, mix(hy*.86, hy - m.y - mr*1.2, step(abs(x - m.x), mr*1.15 + T*.3)));
    if (T < em*.26) continue;
    float g = pop(.5 + .06*float(i) + .3*near); if (g < .02) continue;
    vec2 v = p - vec2(x, hy + hill(x, 0.) + em*.045*near); v.x += v.y*.012*sin(uT*.8 + f); v /= g; v.y = -v.y; float W = T*.30;
    if (abs(v.x) > W*1.2 || v.y > T*1.1 || v.y < -em*.05) continue;
    vec2 q = vec2(abs(v.x), v.y); float d = 1e5, in_ = 0.;
    for (int j = 0; j < 3; j++){
      float y0 = T*(.12 + .25*float(j)), y1 = y0 + T*(.40 - .02*float(j)), hw = W*(1. - .25*float(j));
      vec2 A = vec2(hw, y0), B = vec2(0., min(y1, T)), e = normalize(vec2(B.y - A.y, A.x)); float dd = max(dot(q - A, e), y0 - q.y);
      d = min(d, dd);
    }
    bool full = k == 1 && mod(float(i), 3.) == 1.; vec3 c = full ? uS : uM;
    lay(acc, uM, cover(max(abs(v.x) - w*.6, max(v.y - T*.14, -v.y))));
    lay(acc, full ? c : uG, cover(d)); if (!full) lay(acc, c, cover(d)*(1. - cover(d + w*.95)));
    else lay(acc, uG, cover(max(abs(v.x) - w*.4, max(v.y - T*.7, T*.12 - v.y))));
  }
  // the ground: two soft hills in one line each
  for (int k = 0; k < 2; k++){
    float y = hy + hill(p.x, 0.) + (em*.05 + em*.16*smoothstep(x0, uRes.x, p.x))*float(k), far = p.x/uRes.x; if (p.y > y) lay(acc, uG, cover(y - p.y)*(k == 0 ? 1. : 0.));
    lay(acc, k == 0 ? uM : uS, stroke(p.y - y, w*(k == 0 ? 1.1 : .7))*step(far, rise*1.02)*(k == 0 ? 1. : step(x0, p.x)));
  }
  return acc;
}`;

/** Each with the seconds its entrance takes. */
export const XMAS = {
  snowfall: [snowfall, 3.2],
  lights: [lights, 3],
  xmastree: [xmastree, 4],
  ornaments: [ornaments, 3.4],
  pinegarland: [pinegarland, 3.4],
  northstar: [northstar, 3.4],
  pines: [pines, 3],
} as const;
