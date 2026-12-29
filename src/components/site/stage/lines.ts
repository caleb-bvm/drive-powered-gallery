/*
 * The quiet scenes: flat colours and clean strokes, in the language of the site
 * (its ring, its flash, its horizon) with the retro and Y2K shapes that go with
 * it. They have no glow, haze or grain; each one is a drawing that is made once
 * and then moves slowly. glsl.ts puts them together with the rest.
 *
 * Widths are CSS pixels, so a stroke stays sharp on any screen.
 */
export const FLAT = `
float cover(float d){ return 1. - smoothstep(-.7, .7, d*uK); }         // inside an edge
float stroke(float d, float w){ return cover(abs(d) - w*.5); }
float wid(){ return clamp(uEm*.0135, 1.25, 3.4); }
float go(float from, float time){ return soft((uT - from)/time); }
// arrives a little larger and settles
float pop(float from){ float x = sat((uT - from)/.7); return x <= 0. ? 0. : 1. + 1.9*pow(x - 1., 3.) + .9*pow(x - 1., 2.); }
// the flash of the site: eight points, four of them long
float burst(vec2 v, float R){
  float a = abs(mod(atan(v.y, v.x) + PI/4., PI/2.) - PI/4.), r = length(v);
  vec2 q = r*vec2(cos(a), sin(a))/max(R, .01), m = .13*vec2(cos(PI/8.), sin(PI/8.));
  vec2 A = a < PI/8. ? vec2(1., 0.) : m, B = a < PI/8. ? m : .54*vec2(cos(PI/4.), sin(PI/4.));
  vec2 e = B - A; return ((q.x - A.x)*e.y - (q.y - A.y)*e.x)/length(e)*R;
}
// a sparkle of four points and hollow sides
float spark(vec2 v, float R){
  v = abs(v)/max(R, .01) + 1e-4; vec2 s = sqrt(v);
  return (s.x + s.y - 1.)/length(.5/s)*R;
}
float seg(vec2 p, vec2 a, vec2 b){ vec2 e = b - a; return length(p - a - e*sat(dot(p - a, e)/dot(e, e))); }
vec2 oval(vec2 q, vec2 r){ float k = length(q/r); return vec2((k - 1.)*k/max(length(q/(r*r)), 1e-4), atan(q.y/r.y, q.x/r.x)); }
// how much of a closed line is drawn already
float drawn(float a, float start, float k){ return k >= 1. ? 1. : 1. - smoothstep(k - .004, k + .004, fract((a - start)/(2.*PI))); }
`;

const orbits = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); vec2 c = uNm.xy + uNm.zw*.5;
  vec2 R = uNm.zw*.5 + em*vec2(.36, .2); R.x = min(R.x, max(uRes.x - c.x, c.x) - em*.05);
  for (int i = 1; i < 5; i++){
    float f = float(i); vec2 r2 = R + em*vec2(f*f*.34 + f*.5, f*f*.11 + f*.26);
    vec2 q = rot(-.07 - .045*f)*(p - c), e = oval(q, r2);
    lay(acc, uM, stroke(e.x, w*.62)*(.78 - f*.1)*drawn(e.y, -2.6 + f*1.1, go(.3 + f*.22, 1.9)));
    float a = uT*.2/f + f*2.35; vec2 pl = r2*vec2(cos(a), sin(a));
    lay(acc, mod(f, 2.) < .5 ? uM : uS, cover(length(q - pl) - em*(.026 + .012*mod(f, 3.))*pop(1.5 + f*.2)));
  }
  // the ring of the site, thin on one side and thick on the other
  vec2 q = rot(-.07)*(p - c), e = oval(q, R); float near = .5 - .5*cos(e.y - 2.4), t = max(w*.6, em*(.006 + .058*near*near));
  lay(acc, uM, cover(max(e.x, -e.x - t))*drawn(e.y, -2.6, go(0., 1.8)));
  float a = 5.75 + uT*.1; vec2 sp = R*vec2(cos(a), sin(a));
  float s = em*.27*pop(1.3);
  lay(acc, uS, cover(burst(rot(.07)*(q - sp), s))*step(.01, s));
  return acc;
}`;

const starburst = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); vec2 q = p - uNm.xy - uNm.zw*.5;
  vec2 R = uNm.zw*.5 + em*vec2(.34, .26); float N = 44., turn = uT*.012;
  // spread as on an oval, so that more of them go to the free side of the header
  float a = atan(q.y/R.y, q.x/R.x) - turn, id = floor(a/(2.*PI)*N + .5); float ra = id*2.*PI/N + turn; id = mod(id, N);
  vec2 dir = R*vec2(cos(ra), sin(ra)); float from = length(dir); dir /= from;
  float r = dot(q, dir), side = dot(q, vec2(-dir.y, dir.x));
  float kind = mod(id, 4.), late = .1 + .5*h1(id + 2.);
  // long ones reach the end of the header; between them, short ones with a ball at the tip
  float L = kind < .5 ? uRes.x : kind == 2. ? em*1.5 : em*.62;
  float k = out3((uT - late)/1.5); L *= k; from += em*(kind < .5 ? 0. : kind == 2. ? .1 : .2);
  float x = (r - from)/max(L, 1.);
  float breath = kind == 2. ? .92 + .08*sin(uT*.8 + id) : 1.;
  if (kind < .5) lay(acc, uM, cover(max(abs(side) - max(w*2.*(1. - x*1.6), w*.3), from - r))*step(r, from + L));
  else {
    lay(acc, kind == 2. ? uM : uS, cover(max(abs(side) - w*.42, max(from - r, r - from - L*breath))));
    float tip = from + L*breath; vec2 v = vec2(r - tip, side);
    if (kind == 2.) lay(acc, uS, cover(length(v) - em*.034*k)); 
    else lay(acc, uS, cover(length(v) - em*.016*k));
  }
  return acc;
}`;

const sparkles = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid();
  float n = clamp(floor(uRes.x/em*1.5) + 8., 12., 24.);
  for (int i = 0; i < 24; i++){
    float f = float(i); if (f >= n) break;
    float a = h1(f + 2.6), b = h1(f + 8.2), late = .15 + f*.09;
    vec2 g = f < 1. ? uNm.xy + vec2(min(uNm.z + em*.3, uRes.x - uNm.x - em*.3), em*.02)
      : f < 5. ? uNm.xy + uNm.zw*vec2(f*.25 - .16, mod(f, 2.) < .5 ? -.12 : 1.16)
      : vec2(uRes.x*((f - 4.6 + .5*a)/(n - 4.4)), uRes.y*(.1 + .8*fract(f*.618 + .1*b)));
    float R = em*(f < 1. ? .42 : f < 5. ? .09 + .08*a : .09 + .3*b*b*b);
    // each one closes and opens again in its turn
    float ph = fract(uT*(.07 + .04*a) + b), wink = uT > 3. ? 1. - .9*exp(-pow((ph - .5)*26., 2.)) : 1.;
    float s = R*pop(late)*wink; if (s < .2) continue;
    vec2 v = rot((1. - wink)*1.2)*(p - g); if (dot(v, v) > R*R*1.4) continue;
    float kind = mod(f, 4.);
    if (kind < .5) lay(acc, uS, cover(burst(v, s)));
    else if (kind < 1.5) lay(acc, uM, cover(spark(v, s)));
    else if (kind < 2.5) { float d = spark(v, s*1.15); lay(acc, uS, cover(d)*(1. - cover(d + w*.8))); }
    else lay(acc, uM, cover(length(v) - s*.17));
  }
  return acc;
}`;

/** Bands that run under the name, climb after it and go on to the end. */
const stripes = `
const float TH = 1.25;
vec2 C1, C2, P1; float RR, FOOT, X0;
void way(){
  FOOT = uNm.y + uNm.w + uEm*.17; X0 = min(uNm.x + uNm.z + uEm*.02, uRes.x - uEm*1.25);
  RR = max(FOOT - uEm*.32, uEm*.8)/(2.*(1. - cos(TH)));
  C1 = vec2(X0, FOOT - RR); vec2 n = vec2(sin(TH), cos(TH)); P1 = C1 + n*RR; C2 = C1 + n*RR*2.;
}
// how far under its middle, and how far along
vec2 lane(vec2 p){
  if (p.x < X0 && p.y > C1.y - RR*.4) return vec2(p.y - FOOT, p.x);
  float arc = RR*TH;
  if (dot(p - P1, vec2(cos(TH), -sin(TH))) < 0.){ vec2 v = p - C1; return vec2(length(v) - RR, X0 + RR*atan(v.x, max(v.y, 0.) + 1e-3)); }
  if (p.x < C2.x){ vec2 v = p - C2; return vec2(RR - length(v), X0 + arc + RR*(TH - atan(-v.x, -v.y))); }
  return vec2(p.y - C2.y + RR, X0 + 2.*arc + p.x - C2.x);
}
vec2 spot(float s){
  float arc = RR*TH;
  if (s < X0) return vec2(s, FOOT);
  if (s < X0 + arc){ float a = (s - X0)/RR; return C1 + RR*vec2(sin(a), cos(a)); }
  if (s < X0 + 2.*arc){ float a = TH - (s - X0 - arc)/RR; return C2 - RR*vec2(sin(a), cos(a)); }
  return vec2(C2.x + s - X0 - 2.*arc, C2.y - RR);
}
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm; way();
  vec2 l = lane(p); float all = X0 + 2.*RR*TH + max(uRes.x - C2.x, 0.) + em, b = em*.042, gap = em*.03;
  for (int i = 0; i < 4; i++){
    float f = float(i), at = (f - 1.5)*(b + gap);
    float end = all*go(.1 + f*.16, 2.1);
    lay(acc, mod(f, 2.) < .5 ? uM : uS, cover(max(abs(l.x - at) - b*.5, l.y - end)));
  }
  // the flash of the site rides on them
  float s = uT < 2.4 ? all*go(.1, 2.1)*.9 : all*.9 + (uT - 2.4)*em*.22; s = mod(s, all + em);
  vec2 v = p - spot(s); float R = em*.25;
  lay(acc, uG, cover(burst(v, R*1.45))); lay(acc, uS, cover(burst(v, R)));
  return acc;
}`;

const lineheart = `
float hrt(vec2 v){ // the tip at the origin, about 1.1 high
  v.x = abs(v.x);
  if (v.y + v.x > 1.) return length(v - vec2(.25, .75)) - .3535534;
  vec2 a = v - vec2(0., 1.), b = v - .5*max(v.x + v.y, 0.);
  return sqrt(min(dot(a, a), dot(b, b)))*sign(v.x - v.y);
}
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid();
  float s = min(em*1.05, uNm.w*.95 + em*.2), cx = min(uNm.x + uNm.z + s*.62, uRes.x - s*.56), mid = uNm.y + uNm.w + em*.05 - s*.5;
  // it echoes outwards, each time fainter
  for (int i = 0; i < 6; i++){
    float ph = fract(uT*.035 + float(i)/6.), k = s*(1. + 4.2*ph)*.9; float in_ = go(2.2 + ph*1.5, .8);
    float d = hrt(vec2(p.x - cx, mid + k*.55 - p.y)/k)*k;
    lay(acc, i == 2 || i == 5 ? uS : uM, stroke(d, w*.75)*smoothstep(0., .12, ph)*(1. - ph)*.62*in_);
  }
  float g = go(0., 2.7)*1.001; vec4 l = line(p, g);
  lay(acc, uM, cover(l.x - max(l.z*em*1.15, w*.6)));
  // a small flash draws it and stays on the heart
  float stay = go(2.7, .5); vec2 h = mix(along(g), vec2(cx + s*.44, mid - s*.42), stay); if (uT < 2.7) h = along(g);
  lay(acc, uS, cover(burst(p - h, em*(uT < 2.7 ? .14 : .1 + .12*stay))));
  return acc;
}`;

const globe = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid();
  float rad = min(uRes.y*.44, uRes.x*.34); float wide = smoothstep(4., 7., uRes.x/em);
  vec2 c = vec2(mix(uRes.x - rad*.75, min(max(uNm.x + uNm.z + rad*1.5, uRes.x*.72), uRes.x - rad*1.35), wide), mix(rad*.98, uRes.y*.47, wide));
  vec2 q = rot(.38)*(p - c)/rad; float r2 = dot(q, q);
  vec3 s = vec3(q.x, -q.y, sqrt(max(1. - r2, 0.))); s.yz = rot(.42)*s.yz;
  float up = go(0., 1.8);
  // meridians turn, parallels stay
  float lon = atan(s.x, s.z) + uT*.12, n = 16.; vec2 cs = normalize(s.xz + 1e-5);
  float fl = max(length(vec2(length(dFdx(cs)), length(dFdy(cs))))*n/(2.*PI), 1e-4), vl = lon*n/(2.*PI);
  float lat = asin(clamp(s.y, -1., 1.))*10./PI, fa = max(fwidth(lat), 1e-4);
  float in_ = step(r2, .992)*step(-q.y*.5 + .5, up*1.02);
  float pxw = w*.72*uK;
  float m = (1. - smoothstep(pxw*.5 - .5, pxw*.5 + .8, abs(fract(vl + .5) - .5)/fl))*(1. - smoothstep(.1, .34, fl));
  float a = (1. - smoothstep(pxw*.5 - .5, pxw*.5 + .8, abs(fract(lat + .5) - .5)/fa))*(1. - smoothstep(.1, .4, fa));
  lay(acc, uM, max(m, a)*in_*.85);
  float d = (length(q) - 1.)*rad;
  lay(acc, uM, stroke(d, w*1.25)*drawn(atan(q.y, q.x), 1.57, go(0., 1.6)));
  // its orbit goes in front and comes back behind
  vec2 k = rot(-.62)*q, R = vec2(1.62, .40), e = oval(k, R); float back = step(k.y, 0.)*step(r2, 1.);
  float t = w*(.7 + 1.5*smoothstep(-.3, 1., k.y/R.y));
  lay(acc, uS, stroke(e.x*rad, t)*(1. - back)*drawn(e.y, 3.1, go(.7, 1.6)));
  float b = 2.2 + uT*.22; vec2 sp = R*vec2(cos(b), sin(b)); vec2 v = (p - c) - transpose(rot(.38))*transpose(rot(-.62))*sp*rad;
  float hid = step(sin(b), 0.)*cover((length(sp) - 1.)*rad);
  float z = em*.25*pop(1.9)*(1. - hid); if (z > .3) lay(acc, uS, cover(burst(v, z)));
  return acc;
}`;

const retrosun = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float wide = smoothstep(4., 7., uRes.x/em);
  // the edge of a planet, as at the end of a page
  // it passes between the name and the small words
  float hy = uNm.y + uNm.w + em*mix(.16, .09, wide), bend = mix(.035, .018, wide)*uRes.y/(uRes.x*uRes.x*.25);
  // the sun, always whole
  float r = min(mix(uRes.x*.27, uRes.y*.45, wide), (hy - em*.14)/1.32), cx = mix(uRes.x - r*1.2, min(max(uRes.x*.74, uNm.x + uNm.z + r*1.15), uRes.x - r*1.1), wide);
  float slope = 2.*bend*(p.x - cx), hz = (p.y - hy - bend*(p.x - cx)*(p.x - cx))/sqrt(1. + slope*slope);
  vec2 c = vec2(cx, hy - r*.32 + r*1.5*(1. - out3(uT/2.4)));
  vec2 q = (p - c)/r; float disc = cover((length(q) - 1.)*r);
  // slats that get wider towards the foot and go down slowly
  float v = (q.y + .3)*8. - uT*.12, f = abs(fract(v) - .5), gap = sat(.07 + .3*(q.y + .3));
  float slat = q.y < -.3 ? 1. : smoothstep(gap - .5*fwidth(v), gap + .5*fwidth(v), .5 - f);
  lay(acc, uM, disc*slat*cover(hz));
  float run = go(.1, 1.7), far = abs(p.x - cx)/max(cx, uRes.x - cx);
  lay(acc, uS, cover(abs(hz) - w*(.35 + .9*exp(-far*far*9.)))*step(far, run*1.02));
  // its reflection
  for (int i = 0; i < 5; i++){
    float k = (float(i) + fract(uT*.08))/5., y = k*k*uRes.y*.24 + w*2.; float len = r*(1.02 - .62*k)*go(1., 1.6);
    lay(acc, uM, stroke(hz - y, w*.9)*cover(abs(p.x - cx) - len)*smoothstep(0., .15, k)*(1. - smoothstep(.8, 1., k)));
  }
  for (int i = 0; i < 6; i++){
    float n = float(i); vec2 g = vec2(cx + r*(n < 3. ? -1.25 - .5*n : 1.2 + .42*(n - 3.)), uRes.y*(.12 + .42*h1(n + 4.))); if (g.x < uNm.x + uNm.z + em*.15) continue;
    float s = em*(.07 + .1*h1(n + 1.))*pop(1.5 + n*.12)*(.8 + .2*sin(uT*.9 + n*2.)); if (s > .3) lay(acc, uS, cover(spark(p - g, s)));
  }
  return acc;
}`;

const waves = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float H = uRes.y, x = p.x/max(uRes.x, em*7.), t = uT*.22;
  // a ribbon made of threads that turns as it goes
  for (int i = 0; i < 16; i++){
    float f = float(i)/15. - .5, a = 5.2*x + t + f*1.5, b = 9.4*x - t*.7 + f*2.6, z = max(uRes.x, em*7.);
    float y = H*(.54 + .30*sin(a)*(.55 + .45*x) + .09*sin(b) + f*.2*(.3 + x));
    float dy = H*(.30*(cos(a)*5.2*(.55 + .45*x) + sin(a)*.45) + .09*cos(b)*9.4 + f*.2)/z;
    float d = (p.y - y)/sqrt(1. + dy*dy);
    lay(acc, i == 3 || i == 12 ? uS : uM, stroke(d, w*(i == 3 || i == 12 ? 1. : .66))*.9*step(p.x, uRes.x*1.02*go(.03*float(i), 2.2)));
  }
  float u = .14 + .72*fract(uT*.022 + .82), k = u*uRes.x/max(uRes.x, em*7.), f = 12./15. - .5;
  vec2 s = vec2(u*uRes.x, H*(.54 + .30*sin(5.2*k + t + f*1.5)*(.55 + .45*k) + .09*sin(9.4*k - t*.7 + f*2.6) + f*.2*(.3 + k)));
  float fade = smoothstep(.14, .18, u)*(1. - smoothstep(.82, .86, u)), R = em*.23*pop(2.)*fade;
  if (R > .3) lay(acc, uS, cover(burst(p - s, R)));
  return acc;
}`;

const tiara = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid()*1.35;
  float S = min(em*.62, uTop.y*.95); float fall = sat((uT - .3)/.6), drop = 1. - fall*fall, hit = uT - .9;
  vec2 c = vec2(clamp(uTop.x, S*.62 + 6., uRes.x - S*.62 - 6.), uTop.y - S*.10);
  // circles that leave it when it lands and stay across the header, each with its small planet
  for (int i = 0; i < 7; i++){
    float f = float(i), R = em*(1.15 + f*.92 + f*f*.06)*out3((hit - f*.08)/1.5); if (hit < f*.08) break;
    vec2 o = c - vec2(0., S*.25); float d = length(p - o) - R;
    lay(acc, uM, stroke(d, w*.5)*(.72 - f*.05));
    float a = .25 + f*.37 + uT*.05*(mod(f, 2.) < .5 ? 1. : -1.); vec2 g = o + R*vec2(cos(a), sin(a)*1.);
    if (f < 2.) continue;
    if (mod(f, 3.) < .5) lay(acc, uS, cover(burst(p - g, em*.17*pop(1.6 + f*.12)))*step(1.6 + f*.12, uT));
    else lay(acc, uS, cover(length(p - g) - em*.03*pop(1.6 + f*.12)));
  }
  float bounce = hit > 0. ? abs(sin(hit*8.))*exp(-hit*5.)*.12 : 0.;
  c.y -= S*(drop*2.4 + bounce);
  vec2 v = rot(.22*(1. - drop) - drop*.7)*(p - c)/S;
  if (uT > .3 && max(abs(v.x), abs(v.y + .3)) < 1.){
    vec2 q = vec2(abs(v.x), v.y);
    vec2 A = vec2(.42, 0.), B = vec2(.54, -.50), C = vec2(.235, -.23), D = vec2(0., -.64);
    float d = min(min(seg(q, vec2(0.), A), seg(q, A, B)), min(seg(q, B, C), seg(q, C, D)))*S;
    // the background fills it, so that the circles go behind
    float top = q.x < C.x ? mix(D.y, C.y, q.x/C.x) : mix(C.y, B.y, (q.x - C.x)/(B.x - C.x));
    float in_ = step(top, q.y)*step(q.y, .14)*step(q.x, .42 - .24*min(q.y, 0.));
    lay(acc, uG, max(in_, cover(d - w*1.6)));
    lay(acc, uM, cover(d - w*.5));
    lay(acc, uM, cover(seg(q, vec2(0., .13), vec2(.42, .13))*S - w*.5));
    lay(acc, uS, cover(min(length(q - D - vec2(0., -.06)), length(q - B - vec2(.02, -.055)))*S - S*.062));
  }
  // short strokes of light over it, now and then
  float k = hit > 0. ? mod(hit, 6.) : -1.;
  if (k > 0. && k < 1.1) for (int i = 0; i < 5; i++){
    float a = -PI/2. - .22 + (float(i) - 2.)*.42; vec2 dir = vec2(cos(a), sin(a)), o = c - vec2(-S*.02, S*.3);
    float r0 = S*(.62 + .34*out3(k/.8)), r1 = S*(.62 + .5*out3(k/.4));
    if (r1 > r0) lay(acc, uS, cover(seg(p, o + dir*r0, o + dir*r1) - w*.45));
  }
  return acc;
}`;

const flutter = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm;
  for (int i = 0; i < 9; i++){
    float f = float(i); vec2 g = vec2(uRes.x*((f + .3 + .5*h1(f + 1.))/9.), uRes.y*(.1 + .8*fract(f*.618 + .35)));
    float s = em*(.05 + .11*h1(f + 6.))*pop(.6 + f*.13)*(.75 + .25*sin(uT*.8 + f*2.1)); if (s < .3) continue;
    lay(acc, mod(f, 3.) < .5 ? uS : uM, cover(spark(p - g, s)));
  }
  return acc;
}`;

const links = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float met = out3((uT - .1)/1.7), r = min(em*.56, uRes.y*.3);
  vec2 c = vec2(min(uNm.x + uNm.z + r*1.9, uRes.x - r*1.75), max(uNm.y + uNm.w*.38, r*1.2));
  vec2 A = c - vec2(r*.62 + (1. - met)*em*3., 0.), B = c + vec2(r*.62 + (1. - met)*em*3., 0.);
  float a = length(p - A), b = length(p - B);
  // ripples of the two, that cross over the whole header
  for (int i = 1; i < 9; i++){
    float f = float(i), k = go(1.3 + f*.12, .9), R = r + em*(.30*f + .035*f*f)*k + em*.03*sin(uT*.7 - f*.6)*k, al = (.62 - f*.055)*k;
    lay(acc, uM, stroke(a - R, w*.55)*al); lay(acc, uS, stroke(b - R, w*.55)*al*.8);
  }
  // each is thicker on one side, and one goes over and under the other
  float ta = max(w, em*(.022 + .05*pow(.5 - .5*(p.x - A.x)/max(a, 1.), 2.))), tb = max(w, em*(.022 + .05*pow(.5 + .5*(p.x - B.x)/max(b, 1.), 2.)));
  float da = max(a - r, r - ta - a), db = max(b - r, r - tb - b), air = w*1.1;
  lay(acc, uG, cover(a - r)); lay(acc, uG, cover(b - r));
  lay(acc, uM, cover(da));
  lay(acc, uG, cover(db - air)); lay(acc, uS, cover(db));
  if (p.y > c.y){ lay(acc, uG, cover(da - air)*cover(-(p.y - c.y - r*.2))); lay(acc, uM, cover(da)); }
  float s = em*.24*pop(1.6); if (s > .3) lay(acc, uS, cover(burst(p - A + vec2(r*.72, r*.72), s)));
  return acc;
}`;

const daisies = `
vec4 scene(vec2 p){
  vec4 acc = vec4(0); float em = uEm, w = wid(); float n = clamp(floor(uRes.x/em*.9) + 3., 7., 13.);
  for (int i = 0; i < 13; i++){
    float f = float(i); if (f >= n) break;
    float a = h1(f + 3.1), b = h1(f + 7.7), R = em*(f < 1. ? .44 : f < 2. ? .24 : .2 + .34*b);
    vec2 g = f < 1. ? vec2(min(uNm.x + uNm.z + em*.42, uRes.x - em*.34), uNm.y + em*.12)
      : f < 2. ? uNm.xy + vec2(-em*.1, uNm.w + em*.08)
      : vec2(uRes.x*(f - 1.5 + .4*a)/(n - 1.7), mod(f, 2.) < .5 ? uRes.y*(.02 + .14*a) : uRes.y*(.97 - .16*b));
    // in the free part of a wide header they also stand in the middle
    if (f > 1. && g.x > uNm.x + uNm.z + em*1.3) g.y = uRes.y*(.1 + .8*fract(f*.618 + .2));
    // and leave the small words alone
    if (f > 1. && g.y > uNm.y + uNm.w && g.x < uNm.x + uNm.z) continue;
    g.y += em*.025*sin(uT*.7 + f*2.);
    float s = R*pop(.15 + f*.12); vec2 v = p - g; if (s < .5 || length(v) > R*1.25) continue;
    float an = atan(v.y, v.x) + (uT*.1 + 1.6*(1. - go(.15 + f*.12, 1.4)))*(mod(f, 2.) < .5 ? 1. : -1.) + a*6., r = length(v);
    // eight round petals
    float pa = mod(an + PI/8., PI/4.) - PI/8.; vec2 q = r*vec2(cos(pa), sin(pa));
    float d = min(length(q - vec2(s*.70, 0.)) - s*.255, r - s*.66);
    bool full = mod(f, 3.) > 1.5 && (g.x > uNm.x + uNm.z || g.y > uNm.y + uNm.w); // never dark behind dark letters
    lay(acc, full ? uM : uG, cover(d));
    if (!full) lay(acc, uM, cover(d)*(1. - cover(d + w*1.1)));
    else lay(acc, uG, stroke(r - s*.34, w*1.1));
    lay(acc, uS, cover(r - s*.26));
  }
  return acc;
}`;

/** Each with the seconds its entrance takes. */
export const LINES = {
  orbits: [orbits, 3.4],
  starburst: [starburst, 2.6],
  sparkles: [sparkles, 3],
  stripes: [stripes, 2.8],
  lineheart: [lineheart, 4.4],
  globe: [globe, 3],
  retrosun: [retrosun, 3],
  waves: [waves, 3],
  tiara: [tiara, 3.2],
  flutter: [flutter, 4.4],
  links: [links, 3.4],
  daisies: [daisies, 2.6],
} as const;
