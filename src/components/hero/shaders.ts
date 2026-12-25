// All custom GLSL for the hero. Everything renders in display (sRGB-encoded) space.

export const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 7.1; a *= .5; } return s; }
float noise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  float n000 = hash13(i), n100 = hash13(i+vec3(1,0,0)), n010 = hash13(i+vec3(0,1,0)), n110 = hash13(i+vec3(1,1,0));
  float n001 = hash13(i+vec3(0,0,1)), n101 = hash13(i+vec3(1,0,1)), n011 = hash13(i+vec3(0,1,1)), n111 = hash13(i+vec3(1,1,1));
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z); }
vec3 pot(vec3 p){ return vec3(noise3(p), noise3(p + vec3(31.4,17.7,9.2)), noise3(p + vec3(-21.1,5.3,47.9))); }
vec3 curl(vec3 p){ float e = .12;
  vec3 dx = pot(p+vec3(e,0,0)) - pot(p-vec3(e,0,0));
  vec3 dy = pot(p+vec3(0,e,0)) - pot(p-vec3(0,e,0));
  vec3 dz = pot(p+vec3(0,0,e)) - pot(p-vec3(0,0,e));
  return vec3(dy.z-dz.y, dz.x-dx.z, dx.y-dy.x) / (2.*e); }
`;

/** Cursor trail field: the cursor leaves a decaying trail of "pushes"; stateless spring-like reform. */
export const TRAIL = /* glsl */ `
#define TRAIL_N 16
uniform vec4 uTrailA[TRAIL_N]; // xy world pos, z strength, w radius
uniform vec4 uTrailB[TRAIL_N]; // xy direction (velocity), z unused
vec3 trailField(vec2 p){ // xy displacement, z = "light catch" amount
  vec2 d = vec2(0.); float lit = 0.;
  for(int i=0;i<TRAIL_N;i++){
    vec4 A = uTrailA[i]; vec4 B = uTrailB[i];
    vec2 q = p - A.xy; float r2 = dot(q,q); float R = max(A.w, .001);
    float fall = exp(-r2/(R*R)); float s = A.z * fall;
    vec2 n = q / (sqrt(r2) + 1e-3);
    d += (n*.55 + vec2(-n.y, n.x)*.38 + B.xy*.95) * s;
    lit += s;
  }
  return vec3(d, lit);
}
`;

// ---------------------------------------------------------------- layer (frames / flowers / wall)
export const layerVert = /* glsl */ `
uniform float uTime; uniform float uSway;
varying vec2 vUv; varying vec3 vWorld; varying vec2 vNdc;
void main(){
  vUv = uv; vec3 p = position;
  if(uSway > 0.){ float k = length(uv - vec2(.5,.5)) ; 
    p.x += sin(uTime*.9 + uv.y*4. + uv.x*2.) * uSway * k * .5;
    p.y += cos(uTime*.7 + uv.x*3.) * uSway * k * .28; }
  vec4 w = modelMatrix * vec4(p, 1.); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; vNdc = gl_Position.xy / gl_Position.w;
}`;

export const layerFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uBlur;        // base dof radius (uv)
uniform float uCorner;      // extra blur toward screen corners
uniform float uGlobal;      // intro blur 0..1
uniform float uHover; uniform float uSheen; uniform float uReveal; uniform float uTime;
uniform float uBright;
varying vec2 vUv; varying vec3 vWorld; varying vec2 vNdc;
vec4 tap(vec2 uv, float r){
  vec4 acc = vec4(0.);
  float rr0 = max(r, 0.);
  for(int i=0;i<9;i++){ float fi = float(i); float a = fi*2.39996; float rr = sqrt((fi+.5)/9.)*rr0;
    vec4 s = texture2D(uMap, clamp(uv + vec2(cos(a), sin(a))*rr, 0., 1.)); acc += vec4(s.rgb*s.a, s.a); }
  return vec4(acc.rgb/max(acc.a,1e-4), acc.a/9.);
}
void main(){
  float rad = length(vNdc);
  float r = uBlur + uGlobal*.010 + smoothstep(.55,1.4,rad)*uCorner;
  r *= (1. - uHover*.9);
  vec4 c = tap(vUv, r);
  if(uHover > .002){ vec4 b = tap(vUv, .0045); c.rgb += (c.rgb - b.rgb) * 1.5 * uHover; }
  float lit = smoothstep(-9., 11., vWorld.x*.55 + vWorld.y*.85);
  c.rgb *= (.80 + .38*lit) * uBright;
  float lum = dot(c.rgb, vec3(.299,.587,.114));
  c.rgb = mix(c.rgb, vec3(lum)*vec3(1.06,.95,.80), .10);
  float d = (vUv.x*.75 + (1.-vUv.y)*.55) - mix(-.35, 1.5, uSheen);
  float band = exp(-d*d*26.);
  float gold = smoothstep(.22,.8,lum);
  c.rgb += vec3(1.,.80,.46) * band * uHover * (.08 + .62*gold) * c.a;
  c.rgb *= 1. + uHover*.07;
  c.a *= uReveal;
  gl_FragColor = vec4(c.rgb, c.a);
}`;

// ---------------------------------------------------------------- soft physical shadow
export const shadowFrag = /* glsl */ `
uniform sampler2D uMap; uniform float uReveal; uniform float uOpacity; uniform float uRadius; uniform float uS;
varying vec2 vUv;
void main(){
  float a = 0.;
  for(int i=0;i<12;i++){ float fi = float(i); float ang = fi*2.39996; float rr = sqrt((fi+.5)/12.)*uRadius;
    vec2 q = (vUv - .5)*uS + .5 + vec2(cos(ang), sin(ang))*rr;
    float inside = step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    a += texture2D(uMap, q).a * inside; }
  a /= 12.;
  gl_FragColor = vec4(.035,.006,.008, a * uOpacity * uReveal);
}`;

// ---------------------------------------------------------------- couple portrait
export const coupleVert = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export const coupleFrag = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uSize; uniform vec2 uPx; uniform float uProgress; uniform float uTime; uniform float uAmp; uniform float uReveal;
varying vec2 vUv; varying vec3 vWorld;
${NOISE}
${TRAIL}
void main(){
  vec2 uv = vUv;
  vec2 px = uPx; // 1 / image pixels
  float aC = texture2D(uMap, uv).a;
  // how porous is this place (silhouette edge, veil, lace)
  float mn = aC, mx = aC;
  for(int i=0;i<8;i++){ float a = float(i)*.7853982; float aa = texture2D(uMap, uv + vec2(cos(a),sin(a))*px*7.).a; mn = min(mn,aa); mx = max(mx,aa); }
  float edgeW = smoothstep(.06,.65, mx - mn);
  float veil = smoothstep(.02,.2,aC) * (1. - smoothstep(.5,.95,aC));
  edgeW = max(edgeW, veil);
  // faces are never touched
  vec2 pf = vec2(uv.x*565., (1.-uv.y)*655.);
  float f1 = length((pf - vec2(190.,92.)) / vec2(92.,108.));
  float f2 = length((pf - vec2(313.,125.)) / vec2(84.,100.));
  float face = smoothstep(.95,1.5,min(f1,f2));
  vec3 tf = trailField(vWorld.xy);
  vec2 disp = tf.xy * uAmp * edgeW * face;
  float dl = length(disp);
  vec2 uv2 = uv - disp / uSize;
  // lace / veil ripple that follows the cursor
  uv2 += vec2(sin(uv.y*60. + uTime*2.), cos(uv.x*60. + uTime*1.7)) * px * 2.2 * min(dl*4.,1.) * edgeW;
  vec4 c = texture2D(uMap, uv2);
  float a = c.a;
  // grain break-up where the dispersion is strong
  float gn = hash12(floor(uv*vec2(565.,655.)/1.5) + floor(uTime*8.));
  a *= 1. - step(gn, smoothstep(.02,.35,dl)*.85) ;
  // intro: golden dust dissolve
  float nz = fbm(uv*vec2(5.,6.) + 3.1);
  float t = nz*.72 + (1.-uv.y)*.28;
  float thr = uProgress*1.32 - .18;
  float vis = smoothstep(thr, thr-.04, t);
  float band = smoothstep(.10, 0., abs(t - thr)) * step(.001, uProgress) * (1. - step(.999, uProgress));
  a *= vis;
  vec3 col = c.rgb;
  // grade into the gallery: warm, slightly desaturated, light from upper-right
  float lum = dot(col, vec3(.299,.587,.114));
  col = mix(col, vec3(lum)*vec3(1.06,.96,.82), .14);
  vec2 L = normalize(vec2(.72,.69));
  col *= .90 + .24*clamp(dot(uv-.5, L)*1.5 + .5, 0., 1.);
  // rim light from the upper right derived from the alpha gradient
  vec2 g = vec2(0.);
  for(int i=0;i<8;i++){ float ang = float(i)*.7853982; vec2 dir = vec2(cos(ang),sin(ang)); g += dir * texture2D(uMap, uv + dir*px*5.).a; }
  vec2 nrm = normalize(-g + 1e-4);
  float edgeAmt = clamp(length(g)*.35, 0., 1.) * smoothstep(.05,.7,aC);
  float rim = pow(max(dot(nrm, L), 0.), 2.2) * edgeAmt * face;
  col += vec3(1.,.82,.52) * rim * .55;
  col += vec3(1.,.84,.55) * band * 1.1 * a;
  col += vec3(1.,.88,.62) * smoothstep(0.,1.,tf.z) * edgeW * .28 * face;   // catches light when disturbed
  // Gentle bottom edge fade so suit trousers never show a hard floating edge on taller viewports
  float botSoft = smoothstep(0., .06, uv.y);
  gl_FragColor = vec4(col, a * botSoft * uReveal);
}`;

// ---------------------------------------------------------------- particles from the couple's silhouette
export const edgePartVert = /* glsl */ `
attribute vec4 aSeed; attribute vec3 aCol;
uniform float uTime; uniform float uIntro; uniform float uPush; uniform float uSize; uniform float uScale; uniform float uAmp;
varying vec3 vCol; varying float vAlpha; varying float vSoft;
${NOISE}
${TRAIL}
void main(){
  vec3 base = position;
  float rate = .035 + .05*aSeed.x;
  float life = fract(uTime*rate + aSeed.y);
  float mobile = step(.42, aSeed.w);                 // part of the grains stay (porous silhouette), part lift away
  float lift = life*life * mobile;
  vec3 drift = vec3(.35,.62,.12) * lift * (.7 + aSeed.z) * 1.7;
  vec3 cv = curl(base*.85 + vec3(0.,0.,uTime*.06)) * (lift*.85 + .03);
  vec3 p = base + drift + cv;
  // intro: converge from the golden haze
  float ip = clamp(uIntro*1.5 - aSeed.y*.5, 0., 1.); ip = ip*ip*(3.-2.*ip);
  vec3 scatter = (vec3(hash12(aSeed.xy*91.), hash12(aSeed.yz*57.), hash12(aSeed.zw*33.)) - .5) * vec3(5.,4.,3.) + vec3(.8,1.3,1.5);
  p += scatter * (1. - ip);
  vec4 wp = modelMatrix * vec4(p, 1.);
  vec3 tf = trailField(wp.xy);
  wp.xy += tf.xy * uAmp * (.65 + aSeed.z*.9);
  wp.z += pow(uPush, 2.) * 22. * (.5 + aSeed.x);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  float sz = uSize * (.55 + aSeed.z*.9);
  gl_PointSize = max(1., sz * uScale / max(-mv.z, .1));
  float catchL = smoothstep(0., .9, tf.z);
  vec3 sand = vec3(.93,.78,.50);
  vCol = mix(mix(sand, aCol*1.05, .38), vec3(1.,.90,.66), catchL*.85);
  float twinkle = .75 + .25*sin(uTime*1.3 + aSeed.x*40.);
  vAlpha = ip * (mix(.48, sin(3.14159*life), mobile*.75)) * (.52 + catchL*.38) * twinkle;
  vSoft = .35;
}`;

export const partFrag = /* glsl */ `
varying vec3 vCol; varying float vAlpha; varying float vSoft;
void main(){
  float r = length(gl_PointCoord - .5) * 2.;
  float a = 1. - smoothstep(vSoft, 1., r);
  if(a < .01) discard;
  gl_FragColor = vec4(vCol, a * vAlpha);
}`;

// ---------------------------------------------------------------- ambient dust motes across multiple depths
export const dustVert = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime; uniform float uPush; uniform float uSize; uniform float uScale; uniform float uFocus; uniform float uIntro; uniform float uAmp;
varying vec3 vCol; varying float vAlpha; varying float vSoft;
${NOISE}
${TRAIL}
void main(){
  vec3 b = position;
  float t = uTime;
  vec3 p = b + curl(b*.22 + vec3(0.,0.,t*.035)) * 1.6;
  p.y = mod(p.y + t*(.05 + .08*aSeed.x) + 9., 18.) - 9.;
  p.x += sin(t*.2 + aSeed.y*30.) * .25;
  vec3 tf = trailField(p.xy);
  p.xy += tf.xy * uAmp * (.5 + aSeed.z) * .8;
  p.z += pow(uPush, 2.) * 26. * (.4 + aSeed.x);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float depth = abs(p.z - uFocus);
  float soft = smoothstep(1.5, 8., depth);
  vSoft = .25 + soft*.7;
  float sz = uSize * (.5 + aSeed.z) * (1. + soft*1.6);
  gl_PointSize = max(1., sz * uScale / max(-mv.z, .1));
  float catchL = smoothstep(0., .9, tf.z);
  vCol = mix(vec3(.96,.80,.52), vec3(1.,.92,.70), catchL);
  float tw = .55 + .45*sin(t*.8 + aSeed.w*60.);
  float edgeFade = smoothstep(9., 7., abs(p.y));
  vAlpha = (.55 - soft*.3) * tw * edgeFade * (.8 + catchL*.5) * uIntro;
}`;

// ---------------------------------------------------------------- light shaft from the upper right
export const shaftFrag = /* glsl */ `
uniform float uTime; uniform float uStrength; varying vec2 vUv;
${NOISE}
void main(){
  vec2 o = vec2(1.08, 1.12); vec2 d = vUv - o; float len = length(d);
  float ang = atan(d.y, d.x);
  float s = vnoise(vec2(ang*16., uTime*.05)) * .6 + vnoise(vec2(ang*41. + 3., uTime*.03)) * .4;
  s = pow(s, 2.2);
  float fall = smoothstep(1.55, .0, len);
  float haze = fbm(vUv*3. + vec2(uTime*.01, 0.)) ;
  float v = (s*1.1 + .12) * fall * (.7 + .6*haze);
  gl_FragColor = vec4(vec3(1.,.78,.44) * v * uStrength, 1.);
}`;
export const planeVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;

// ---------------------------------------------------------------- post: dof-ish blur, vignette, grain, fade
export const postVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const postFrag = /* glsl */ `
uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime; uniform float uHaze; uniform float uBlur; uniform float uPush; uniform float uFade; uniform float uDispersion;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv; vec2 c = uv - .5; float aspect = uRes.x/max(uRes.y, 1.0);
  float rad = length(c*vec2(aspect,1.));
  // radial blur toward the far corners (+ global intro blur + push streak + scroll dispersion)
  float amt = smoothstep(.55, 1.15, rad) * .009 + uBlur*.006 + uPush*.05*smoothstep(.1,.9,rad) + uDispersion*.022*smoothstep(.15,.95,rad);
  vec3 col = vec3(0.);
  float tot = 0.;
  for(int i=0;i<9;i++){ float fi = float(i)/8. - .5; float w = 1. - abs(fi)*1.2;
    vec2 suv = clamp(uv - c*fi*amt*2., 0.0, 1.0);
    if(uDispersion > .005){
      // Signature refe4.webm chromatic prism wave (warm ivory/amber/rose optical split!)
      float ca = uDispersion * .014 * smoothstep(.18, .92, rad);
      vec2 dir = normalize(c + 1e-4) * ca;
      float rC = texture2D(uTex, clamp(suv + dir, 0.0, 1.0)).r;
      float gC = texture2D(uTex, suv).g;
      float bC = texture2D(uTex, clamp(suv - dir * 1.15, 0.0, 1.0)).b;
      col += vec3(rC, gC, bC) * w;
    } else {
      col += texture2D(uTex, suv).rgb * w;
    }
    tot += w;
  }
  col /= tot;
  if(uBlur > .01){ vec3 b = vec3(0.); for(int i=0;i<8;i++){ float a = float(i)*.785398; b += texture2D(uTex, uv + vec2(cos(a),sin(a))*uBlur*.006*vec2(1./aspect,1.)).rgb; } col = mix(col, b/8., uBlur*.55); }
  // haze
  float hz = fbm(uv*2.5 + vec2(uTime*.02, 0.));
  col = mix(col, vec3(.55,.36,.18)*(.6+.8*hz), uHaze*.42);
  // Subtle warm prism mist flare at peak scroll transition (refe4.webm t=16.9s / t=36.5s / t=74.5s)
  if(uDispersion > .01){
    float prismBand = exp(-pow(abs(uv.y - .32 - sin(uv.x*4. + uTime)*.08)*4.5, 2.));
    col += vec3(.22, .14, .06) * prismBand * uDispersion * .65;
  }
  // irregular vignette, lit from the upper right
  float n = fbm(uv*3. + vec2(0., uTime*.015));
  float v = smoothstep(.30, 1.0, rad * (1. + .45*(n-.5)));
  float lightM = smoothstep(.1, 1.1, dot(c, vec2(.72,.69)) * 2.1);
  v *= 1. - lightM*.7;
  col *= 1. - v*.62;
  col = mix(col, col*vec3(1.04,.97,.9), .5);
  // film grain
  float gr = hash12(uv*uRes + fract(uTime)*91.7) - .5;
  float lum = dot(col, vec3(.3,.59,.11));
  col += gr * .075 * (1.1 - lum);
  col = mix(col, vec3(.055,.012,.014), uFade);
  gl_FragColor = vec4(col, 1.);
}`;

