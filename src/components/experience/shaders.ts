// Custom GLSL shader library for Crystals 01 & 02, Floor Caustics, Sacred Gateway,
// and the Interactive Morphing 3D Particle Carousel.

import { NOISE, TRAIL } from "@/components/hero/shaders";

// ---------------------------------------------------------------- Crystal 3D glass facet shell
export const crystalShellVert = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosL;
varying vec2 vUv;
void main(){
  vUv = uv;
  vPosL = position;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const crystalShellFrag = /* glsl */ `
uniform float uTime;
uniform float uHover;
uniform float uOpacity;
uniform vec3 uTint;       // warm amber or champagne olive-rose
uniform vec3 uAccent;     // fiery golden rim glow
uniform vec2 uPointer;    // local cursor -1..1
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosL;
varying vec2 vUv;
${NOISE}

void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  // Subtle micro-facet surface imperfection perturbation
  float imp = fbm(vPosL.xy * 4.5 + vPosL.z * 3.0);
  N = normalize(N + vec3(imp - 0.5, (vnoise(vPosL.xy * 9.0) - 0.5), 0.0) * (0.09 + uHover * 0.08));

  float ndv = abs(dot(N, V));
  float fresnel = pow(1.0 - ndv, 2.1);
  float rimSharp = pow(1.0 - ndv, 4.2);

  // Key light entering from upper-right (consistent with Hero museum lighting)
  vec3 L1 = normalize(vec3(0.75, 0.85, 0.65));
  vec3 L2 = normalize(vec3(-0.65, -0.3, 0.72));
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
  float spec2 = pow(max(dot(N, H2), 0.0), 18.0) * 0.45;

  // Dynamic light sheen shifting with cursor hover
  vec3 Lp = normalize(vec3(uPointer.x * 1.1 + 0.5, uPointer.y * 0.9 + 0.5, 0.8));
  float hoverSpec = pow(max(dot(N, normalize(Lp + V)), 0.0), 28.0) * uHover * 0.85;

  // Distance from crystal center -> keep the portrait center glass clear!
  float edgeDist = length(vPosL.xy / vec2(1.48, 2.02));
  float bevelMask = smoothstep(0.46, 0.92, edgeDist);

  // Internal crystal fracture / facet glint veins along the bevel
  float veinA = abs(vnoise(vPosL.xy * 7.5 + vPosL.z * 4.0) - 0.5);
  float veinB = abs(vnoise(vPosL.xy * 13.0 - vPosL.z * 6.0 + 11.2) - 0.5);
  float glint = (smoothstep(0.06, 0.0, veinA) + smoothstep(0.05, 0.0, veinB) * 0.65) * bevelMask;

  // Subtle warm chromatic edge dispersion along beveled normals (no rainbow cyberpunk!)
  vec3 disp = vec3(
    pow(1.0 - ndv, 1.8) * 1.15,
    pow(1.0 - ndv, 2.3) * 0.95,
    pow(1.0 - ndv, 3.4) * 0.65
  );

  // Liquid edge shimmer on hover
  float shimmer = 0.88 + 0.12 * sin(uTime * 1.8 + vPosL.y * 5.0 + vPosL.x * 3.0);

  vec3 col = mix(uTint, uAccent, clamp(fresnel * 1.1 + imp * 0.35, 0.0, 1.0));
  col += disp * uAccent * 0.62 * bevelMask;
  col += vec3(1.0, 0.90, 0.68) * (spec1 * 1.35 + spec2 + hoverSpec) * shimmer;
  col += vec3(1.0, 0.86, 0.58) * glint * (0.48 + uHover * 0.35);
  col += uAccent * rimSharp * 0.95;

  // Transparent in the center window so the crisp 1:1 face shines through!
  float baseAlpha = mix(0.035, 0.62, fresnel) + bevelMask * 0.24 + rimSharp * 0.36;
  float alpha = clamp(baseAlpha + spec1 * 0.65 + hoverSpec * 0.4 + glint * 0.25, 0.0, 0.92);
  alpha *= uOpacity;
  gl_FragColor = vec4(col, alpha);
}`;

// ---------------------------------------------------------------- Pre-rendered Transparent Solo Crystal Photo Shader
// Preserves 100% of the photorealistic uploaded crystal PNGs with subtle edge-only hover shimmer,
// warm museum rim light, and sweeping golden bevel sheen (zero face distortion!).
export const photoCrystalFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uHover;
uniform float uOpacity;
uniform vec2 uPointer;
uniform vec3 uRimColor;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv;
  vec4 tex = texture2D(uMap, uv);
  if (tex.a < 0.01) discard;

  // Detect outer beveled crystal edge via alpha gradient
  vec2 px = vec2(1.0 / 553.0, 1.0 / 892.0);
  float aL = texture2D(uMap, clamp(uv - vec2(px.x * 7.0, 0.0), 0.0, 1.0)).a;
  float aR = texture2D(uMap, clamp(uv + vec2(px.x * 7.0, 0.0), 0.0, 1.0)).a;
  float aU = texture2D(uMap, clamp(uv + vec2(0.0, px.y * 7.0), 0.0, 1.0)).a;
  float aD = texture2D(uMap, clamp(uv - vec2(0.0, px.y * 7.0), 0.0, 1.0)).a;
  float edge = clamp(1.0 - min(min(aL, aR), min(aU, aD)), 0.0, 1.0);

  vec3 col = tex.rgb;
  // Gentle warm golden bevel highlight responding to cursor hover
  float sheenPos = (uv.x * 0.72 + uv.y * 0.55) - (0.15 + 0.7 * fract(uTime * 0.11));
  float sweep = exp(-sheenPos * sheenPos * 22.0) * (0.14 + uHover * 0.34);
  float pLight = exp(-pow(length((uv - 0.5) - uPointer * 0.35), 2.0) * 5.0) * uHover * 0.22;

  // Restrict shimmer glow strictly to the faceted rim so the face stays 100% crisp!
  float rimFactor = smoothstep(0.15, 0.95, edge);
  col += uRimColor * (rimFactor * (0.18 + uHover * 0.28) + sweep * (0.35 + rimFactor * 0.65) + pLight * rimFactor);
  col *= 1.0 + uHover * 0.05;

  gl_FragColor = vec4(col, tex.a * uOpacity);
}`;

// ---------------------------------------------------------------- Crystal interior backdrop + portrait
export const crystalInteriorVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vPosL;
void main(){
  vUv = uv;
  vPosL = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

export const crystalBackdropFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uHover;
uniform float uOpacity;
uniform vec2 uParallax;
uniform vec3 uWarmTint;
varying vec2 vUv;
varying vec3 vPosL;
${NOISE}
void main(){
  // Subtle edge-only glass refraction around the crystal perimeter
  vec2 c = vUv - 0.5;
  float r = length(c * vec2(1.0, 0.82));
  float edge = smoothstep(0.28, 0.54, r);
  float wave = sin(vUv.y * 16.0 + uTime * 1.1) * cos(vUv.x * 12.0 - uTime * 0.8);
  vec2 refractOff = normalize(c + 1e-4) * edge * (0.018 + uHover * 0.028) + wave * edge * 0.006;

  vec2 uv = clamp((vUv - 0.5) * 0.88 + 0.5 - uParallax * 0.045 - refractOff, 0.02, 0.98);
  vec3 col = texture2D(uMap, uv).rgb;
  // Blend softly with warm museum ambiance
  col = mix(col, col * uWarmTint, 0.42);
  // Subtle warm light from upper right
  float lit = smoothstep(-0.4, 0.9, c.x * 0.7 + c.y * 0.9);
  col *= 0.76 + 0.36 * lit;
  // Soft inner bevel vignette
  col *= 1.0 - smoothstep(0.32, 0.58, r) * 0.45;
  // Rim warmth on glass edges
  col += uWarmTint * smoothstep(0.35, 0.56, r) * 0.25 * (0.8 + uHover * 0.5);
  gl_FragColor = vec4(col, uOpacity);
}`;

export const crystalPortraitFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uHover;
uniform float uOpacity;
uniform vec2 uParallax;
uniform vec2 uFaceCenter; // uv coords of face center (protected from ALL distortion!)
uniform vec3 uRimColor;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 c = vUv - 0.5;
  float faceD = length((vUv - uFaceCenter) / vec2(0.24, 0.22));
  // Strict zero-distortion zone over the face!
  float safeFace = smoothstep(0.95, 1.85, faceD);

  float edgeR = length(c * vec2(1.15, 0.9));
  float edgeRefract = smoothstep(0.36, 0.55, edgeR) * safeFace;
  vec2 distOff = normalize(c + 1e-4) * edgeRefract * (0.008 + uHover * 0.015);

  vec2 uv = clamp(vUv - uParallax * 0.018 - distOff, 0.0, 1.0);
  vec4 tex = texture2D(uMap, uv);
  vec3 col = tex.rgb;
  // Warm editorial museum color grade preserving true natural skin tones
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum) * vec3(1.04, 0.97, 0.87), 0.08);
  // Subtle upper-right golden rim highlight from alpha gradient
  vec2 px = vec2(1.0 / 900.0, 1.0 / 1200.0);
  float aR = texture2D(uMap, clamp(uv + vec2(px.x * 5.0, px.y * 4.0), 0.0, 1.0)).a;
  float rim = clamp(tex.a - aR, 0.0, 1.0) * smoothstep(0.2, 0.8, tex.a) * safeFace;
  col += uRimColor * rim * 0.55;
  // Soft bottom fade into crystal floor / drapery
  float botFade = smoothstep(0.0, 0.14, vUv.y);
  gl_FragColor = vec4(col, tex.a * botFade * uOpacity);
}`;

// ---------------------------------------------------------------- Floor Caustics beneath crystals
export const causticsFrag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * 4.6;
  float r = length(p);
  // Layered organic caustic ripples
  float c = 0.0;
  vec2 q = p * 1.45;
  for(int i=0;i<3;i++){
    float fi = float(i + 1);
    q += vec2(
      sin(q.y * 1.85 + uTime * (0.42 + fi * 0.11)) * 0.55,
      cos(q.x * 1.65 - uTime * (0.36 + fi * 0.09)) * 0.55
    );
    float ridge = abs(sin(q.x + q.y + uTime * 0.25));
    c += pow(1.0 - ridge, 4.5) * 0.42;
  }
  float mask = smoothstep(2.25, 0.2, r);
  float core = exp(-r * r * 1.6) * 0.28;
  float alpha = clamp((c * 0.85 + core) * mask, 0.0, 1.0) * uOpacity;
  gl_FragColor = vec4(uColor * (0.9 + c * 0.7), alpha);
}`;

// ---------------------------------------------------------------- Volumetric upper-right sunbeam
export const crystalRayFrag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 origin = vec2(1.12, 1.15);
  vec2 d = vUv - origin;
  float dist = length(d);
  float ang = atan(d.y, d.x);
  float ray = vnoise(vec2(ang * 14.0, uTime * 0.05)) * 0.65 + vnoise(vec2(ang * 32.0 + 4.0, uTime * 0.03)) * 0.35;
  ray = pow(ray, 2.0);
  float fall = smoothstep(1.55, 0.05, dist);
  float haze = fbm(vUv * 2.8 + vec2(uTime * 0.012, 0.0));
  float v = (ray * 0.95 + 0.16) * fall * (0.65 + 0.55 * haze);
  gl_FragColor = vec4(uColor * v * uOpacity, 1.0);
}`;

// ---------------------------------------------------------------- Warm misty atmospheric dome shader (Igloo-style luminous mist in vintage museum tones)
export const mistBgFrag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColorCenter;
uniform vec3 uColorEdge;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 c = vUv - vec2(0.54, 0.56);
  float d = length(c * vec2(1.05, 1.25));
  float n = fbm(vUv * 2.8 + vec2(uTime * 0.018, -uTime * 0.012));
  float n2 = fbm(vUv * 5.2 - vec2(uTime * 0.012, uTime * 0.02));
  float haze = smoothstep(1.15, 0.08, d + (n - 0.5) * 0.28);
  // Subtle lower warm horizon mist band
  float horizon = exp(-pow((vUv.y - 0.24) * 3.1, 2.0)) * (0.28 + 0.2 * n2);
  vec3 col = mix(uColorEdge, uColorCenter, clamp(haze * 0.88 + horizon * 0.38, 0.0, 1.0));
  // Gentle diagonal museum light beam from upper right
  float beam = smoothstep(1.25, 0.0, length(vUv - vec2(1.02, 1.02))) * (0.45 + 0.55 * n);
  col += vec3(0.32, 0.22, 0.11) * beam * 0.42;
  gl_FragColor = vec4(col, uOpacity);
}`;
export const gatewayBackdropFrag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 c = vUv - 0.5;
  float r = length(c);
  float glow = exp(-r * r * 6.0);
  float haze = fbm(vUv * 4.0 + vec2(uTime * 0.04, -uTime * 0.03));
  vec3 col = mix(vec3(0.08, 0.04, 0.015), vec3(1.0, 0.84, 0.52), glow * (0.5 + 0.35 * haze));
  gl_FragColor = vec4(col, uOpacity * glow * 0.92);
}`;

// Iconic Portal Corona + Voronoi Caustic Web Membrane (translated to warm antique gold/champagne)
export const portalMembraneFrag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uZoomGlow;
varying vec2 vUv;
${NOISE}

float voronoiEdge(vec2 p){
  vec2 n = floor(p);
  vec2 f = fract(p);
  float md1 = 8.0, md2 = 8.0;
  for(int j=-1; j<=1; j++){
    for(int i=-1; i<=1; i++){
      vec2 g = vec2(float(i), float(j));
      vec2 o = vec2(hash12(n + g), hash12(n + g + 17.3));
      o = 0.5 + 0.42 * sin(uTime * 0.38 + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if(d < md1){ md2 = md1; md1 = d; }
      else if(d < md2){ md2 = d; }
    }
  }
  return sqrt(md2) - sqrt(md1);
}

void main(){
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0; // 0 center .. 1 outer edge of disc
  float ang = atan(c.y, c.x);

  float n1 = fbm(vec2(cos(ang), sin(ang)) * 2.4 + vec2(r * 2.6 - uTime * 0.10, uTime * 0.06));
  float n2 = fbm(c * 5.2 + vec2(-uTime * 0.05, uTime * 0.04));

  // Soft, buttery, wide luminous inner corona wrapping the giant outer masonry ring
  float ringDist = abs(r - 0.76);
  float coronaCore = exp(-ringDist * ringDist * 95.0);
  float coronaWide = exp(-ringDist * ringDist * (11.5 - uZoomGlow * 5.5));
  float coronaAng = 0.88 + 0.12 * sin(ang * 6.0 + n1 * 2.4);

  // Subtle soft light breathing out through the 6 outer masonry seams (no harsh flare spikes!)
  float seamRaw = abs(sin((ang + uTime * 0.025) * 3.0));
  float seamLeak = pow(1.0 - seamRaw, 14.0) * smoothstep(0.68, 0.78, r) * smoothstep(0.95, 0.82, r);

  // Ethereal, faint, softly rippling Voronoi energy-web membrane (like delicate silk caustics in mist!)
  float insideMask = smoothstep(0.80, 0.68, r);
  vec2 warp = c + vec2(n1 - 0.5, n2 - 0.5) * 0.09;
  float web1 = smoothstep(0.18, 0.0, voronoiEdge(warp * 9.5 + vec2(uTime * 0.03, -uTime * 0.02)));
  float web2 = smoothstep(0.14, 0.0, voronoiEdge(warp * 17.5 - vec2(uTime * 0.04, uTime * 0.03)));
  float webBias = smoothstep(0.14, 0.74, r);
  float caustics = (web1 * 0.55 + web2 * 0.45) * insideMask * webBias * (0.42 + 0.45 * n2);

  // Soft smoky nebula mist swirling inside the aperture
  float smoke = smoothstep(0.79, 0.12, r) * n1 * (0.30 + 0.22 * webBias);

  // Gentle warm vortex core growing as camera flies through
  float centerBall = exp(-r * r * (18.0 - uZoomGlow * 7.5)) * (0.36 + uZoomGlow * 0.95);

  vec3 warmAmber = vec3(0.78, 0.58, 0.32);
  vec3 goldBloom = vec3(0.98, 0.84, 0.54);
  vec3 hotIvory = vec3(1.0, 0.94, 0.78);

  vec3 col = warmAmber * smoke * 0.85;
  col += goldBloom * (coronaWide * 0.58 + caustics * 0.28 + seamLeak * 0.52) * coronaAng;
  col += hotIvory * (coronaCore * (0.78 + uZoomGlow * 0.45) + centerBall * 0.62);

  float outerClip = smoothstep(0.99, 0.86, r);
  float alpha = clamp((coronaCore * 0.78 + coronaWide * 0.46 + caustics * 0.26 + smoke * 0.36 + seamLeak * 0.42 + centerBall * 0.48) * outerClip, 0.0, 0.88);
  gl_FragColor = vec4(col, alpha * uOpacity);
}`;

// =========================================================================
// INTERACTIVE GPU PING-PONG FBO SAND-REVEAL EFFECT (Crystal 01 & 02 backgrounds!)
// Faithfully recreates the brushed golden-sand reveal with feathery granular edges,
// raised shimmering antique-gold sand ridges around brushstrokes, and 1.5–2s auto-recovery.
// =========================================================================

export const sandTrailFrag = /* glsl */ `
uniform sampler2D uPrev;
uniform vec2 uPointer;    // UV 0..1
uniform vec2 uPrevPointer;
uniform float uSpeed;
uniform float uActive;    // 0..1 pointer active
uniform float uDt;
uniform float uTime;
varying vec2 vUv;
${NOISE}

// distance to segment for silky continuous brushstrokes with zero dots/gaps!
float segDist(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

void main(){
  // Subtle turbulent sand-flow back inward during auto-recovery
  vec2 flow = (vec2(vnoise(vUv * 8.0 + uTime * 0.35), vnoise(vUv * 8.0 + 19.3 - uTime * 0.30)) - 0.5) * 0.0022;
  float prev = texture2D(uPrev, clamp(vUv + flow, 0.0, 1.0)).r;

  // Smooth exponential auto-recovery (~1.7s half-life -> sand smoothly covers back!)
  float decay = exp(-uDt * 1.48);
  float val = prev * decay;

  // Velocity-scaled organic brush stamp
  if (uActive > 0.5) {
    float radius = 0.072 + clamp(uSpeed * 0.025, 0.0, 0.068);
    float d = segDist(vUv, uPrevPointer, uPointer);
    // Perturb edge with noise so even the raw mask is never a clean circle!
    float n = fbm(vUv * 18.0 + vec2(uTime * 0.8, -uTime * 0.6));
    float stroke = smoothstep(radius * (0.82 + n * 0.42), radius * 0.18, d);
    val = max(val, stroke * 0.98);
  }

  gl_FragColor = vec4(val, val, val, 1.0);
}`;

export const sandRevealFrag = /* glsl */ `
uniform sampler2D uTrail;
uniform sampler2D uImg0;
uniform sampler2D uImg1;
uniform sampler2D uImg2;
uniform sampler2D uImg3;
uniform vec4 uRect0; // cx, cy, w, h in UV 0..1
uniform vec4 uRect1;
uniform vec4 uRect2;
uniform vec4 uRect3;
uniform float uTime;
uniform float uOpacity;
uniform float uAspect;
uniform vec3 uSandBase;
uniform vec3 uSandRidge;
varying vec2 vUv;
${NOISE}

vec4 sampleCard(sampler2D tex, vec4 rect, vec2 uv){
  vec2 local = (uv - rect.xy) / rect.zw + 0.5;
  float inX = smoothstep(0.0, 0.09, local.x) * smoothstep(1.0, 0.91, local.x);
  float inY = smoothstep(0.0, 0.11, local.y) * smoothstep(1.0, 0.89, local.y);
  float mask = inX * inY;
  // Slightly irregular torn-parchment / excavated edge feel
  vec2 puv = clamp(local, 0.0, 1.0);
  vec3 c = texture2D(tex, puv).rgb;
  // Warm vintage desaturated sepia-amber museum grade
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(lum) * vec3(1.10, 0.93, 0.72), 0.34);
  c *= 0.88;
  return vec4(c, mask);
}

void main(){
  vec2 uv = vUv;
  float rawTrail = texture2D(uTrail, uv).r;

  // Heavy multi-octave granular sand perturbation for ultra-organic feathery edges!
  float fineGrain = hash12(uv * vec2(1280.0, 720.0) + floor(uTime * 12.0) * 0.07);
  float coarse = fbm(uv * vec2(14.0 * uAspect, 14.0) + vec2(uTime * 0.05, 0.0));
  float med = fbm(uv * vec2(36.0 * uAspect, 36.0) - vec2(0.0, uTime * 0.06));
  float grainNoise = (coarse - 0.5) * 0.36 + (med - 0.5) * 0.22 + (fineGrain - 0.5) * 0.16;

  // Revealed amount perturbed heavily by fine sand grains
  float mask = smoothstep(0.24, 0.62, rawTrail + grainNoise * smoothstep(0.02, 0.25, rawTrail));

  // Protect the center crystal region from revealing stray images directly behind it
  float centerClear = smoothstep(0.14, 0.30, abs(uv.x - 0.5));

  // Composite the 4 hidden vintage memory images underneath the sand
  vec3 under = uSandBase * 0.55;
  float anyImg = 0.0;

  vec4 c0 = sampleCard(uImg0, uRect0, uv);
  under = mix(under, c0.rgb, c0.a); anyImg = max(anyImg, c0.a);
  vec4 c1 = sampleCard(uImg1, uRect1, uv);
  under = mix(under, c1.rgb, c1.a); anyImg = max(anyImg, c1.a);
  vec4 c2 = sampleCard(uImg2, uRect2, uv);
  under = mix(under, c2.rgb, c2.a); anyImg = max(anyImg, c2.a);
  vec4 c3 = sampleCard(uImg3, uRect3, uv);
  under = mix(under, c3.rgb, c3.a); anyImg = max(anyImg, c3.a);

  // Subtle warm sand dust remaining over excavated images
  float microDust = smoothstep(0.75, 1.0, med) * 0.18;
  under = mix(under, uSandRidge, microDust * 0.45);

  // Raised, shimmering antique-gold sand RIDGE piled up along the outer rim of every brushstroke!
  float ridgeRaw = smoothstep(0.05, 0.30, rawTrail) * smoothstep(0.72, 0.34, rawTrail);
  float ridgeSpark = (0.55 + 0.45 * fineGrain) * (0.65 + 0.55 * med);
  float ridge = ridgeRaw * ridgeSpark * (0.55 + 0.45 * centerClear);

  // Compute gentle directional relief shading on the sand ridge (key light from upper-right!)
  float tx = texture2D(uTrail, clamp(uv + vec2(0.006, 0.0), 0.0, 1.0)).r;
  float ty = texture2D(uTrail, clamp(uv + vec2(0.0, 0.008), 0.0, 1.0)).r;
  vec2 grad = vec2(tx - rawTrail, ty - rawTrail);
  float litRidge = clamp(dot(normalize(grad + 1e-4), normalize(vec2(0.72, 0.69))) * 0.5 + 0.5, 0.0, 1.0);

  // Resting velvety dark sandy background texture
  float sandTex = fbm(uv * vec2(12.0 * uAspect, 12.0));
  float fineSand = (hash12(uv * vec2(1600.0, 900.0)) - 0.5) * 0.08;
  vec3 bgSand = uSandBase * (0.86 + sandTex * 0.32 + fineSand);

  // Blend revealed underlying image cleanly through the parted sand (only where trail brushed!)
  float revealAlpha = mask * anyImg * centerClear;
  vec3 col = mix(bgSand, under, revealAlpha);

  // Paint the raised shimmering golden-sand rim ridge over the brushstroke edge!
  vec3 ridgeCol = mix(uSandRidge * 0.85, vec3(1.0, 0.88, 0.58), litRidge * 0.72);
  col = mix(col, ridgeCol, clamp(ridge * 0.88, 0.0, 0.92));

  // Fine shimmering displaced gold sand flecks flying slightly outside the rim
  float flecks = step(0.92, fineGrain) * smoothstep(0.02, 0.22, rawTrail) * (1.0 - mask) * 0.9;
  col += vec3(0.98, 0.84, 0.52) * flecks * 0.65;

  // Output alpha only where brushed/ridged so the warm atmospheric mistBg shines smoothly everywhere else!
  float finalAlpha = clamp(revealAlpha * 0.94 + ridge * 0.82 + flecks * 0.55, 0.0, 1.0) * uOpacity;
  gl_FragColor = vec4(col, finalAlpha);
}`;

// ---------------------------------------------------------------- Morphing 3D Particle Carousel
export const carouselPartVert = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aToneFrom;
attribute float aToneTo;
attribute vec4 aSeed;

uniform float uTime;
uniform float uMorph;     // 0 -> 1 sculpture transition
uniform float uAssemble;  // 0 -> 1 arrival from Sacred Gateway tunnel
uniform float uSize;
uniform float uScale;
uniform float uAmp;
uniform float uOpacity;
varying vec3 vCol;
varying float vAlpha;
varying float vSoft;

${NOISE}
${TRAIL}

void main(){
  // Staggered organic morph curve per particle
  float delay = aSeed.y * 0.34;
  float m = clamp((uMorph - delay) / (1.0 - 0.34), 0.0, 1.0);
  float ms = m * m * (3.0 - 2.0 * m);
  // Dramatic refe4.webm-style curl-vortex ribbons mid-morph (t=62.2s / t=67.1s!)
  float arc = sin(ms * 3.14159265);
  vec3 p = mix(aFrom, aTo, ms);
  vec3 swirl = curl(p * 0.82 + vec3(uTime * 0.16, aSeed.x * 6.0, uTime * 0.14));
  float twistA = arc * (1.6 + aSeed.x * 1.4) * (aSeed.y - 0.5) * 2.0;
  float tca = cos(twistA), tsa = sin(twistA);
  p.xz = mat2(tca, -tsa, tsa, tca) * p.xz;
  p += swirl * (arc * 2.05 + 0.045);
  p += normalize(p + vec3(0.001)) * arc * (0.48 + aSeed.z * 0.95);

  // Arrival from gateway: spiral in gracefully from tunnel depth
  float ap = clamp(uAssemble * 1.35 - aSeed.w * 0.35, 0.0, 1.0);
  ap = ap * ap * (3.0 - 2.0 * ap);
  float ang = (1.0 - ap) * (2.6 + aSeed.x * 2.0);
  float ca = cos(ang), sa = sin(ang);
  p.xz = mat2(ca, -sa, sa, ca) * p.xz;
  p += (vec3(aSeed.x - 0.5, aSeed.y - 0.5, aSeed.z - 0.5) * 6.5) * (1.0 - ap);
  p.z += (1.0 - ap) * 5.0;

  // Organic gentle porous edge shimmer
  p.y += sin(uTime * (0.65 + aSeed.x * 0.6) + aSeed.w * 20.0) * 0.028;

  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec3 tf = trailField(wp.xy);
  wp.xy += tf.xy * uAmp * (0.55 + aSeed.z * 0.85);
  wp.z += tf.z * 0.25;

  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;

  float depthSoft = clamp((-mv.z - 8.5) * 0.055, 0.0, 0.35);
  float sz = uSize * (0.62 + aSeed.z * 0.78) * (1.0 + arc * 0.25);
  gl_PointSize = max(1.15, sz * uScale / max(-mv.z, 0.1));

  // Directional velvety shading (upper-right key light matching Igloo sculpture depth!)
  vec3 worldN = normalize(mat3(modelMatrix) * normalize(p + vec3(0.0, 0.2, 0.35)));
  float diffuse = dot(worldN, normalize(vec3(0.65, 0.75, 0.55))) * 0.5 + 0.5;
  float tone = mix(aToneFrom, aToneTo, ms);

  vec3 shadowCol = vec3(0.24, 0.16, 0.09);     // warm deep sepia-bronze shadow side
  vec3 midCol = vec3(0.68, 0.52, 0.31);        // matte antique gold body
  vec3 litCol = vec3(0.95, 0.85, 0.64);        // luminous champagne-ivory light side
  vec3 catchCol = vec3(1.0, 0.94, 0.78);
  float catchL = smoothstep(0.0, 0.85, tf.z);

  float shade = clamp(diffuse * 0.72 + tone * 0.38, 0.0, 1.0);
  vec3 baseCol = mix(shadowCol, midCol, smoothstep(0.0, 0.58, shade));
  baseCol = mix(baseCol, litCol, smoothstep(0.58, 1.0, shade));
  vCol = mix(baseCol, catchCol, clamp(catchL * 0.82 + arc * 0.25, 0.0, 1.0));

  float twinkle = 0.86 + 0.14 * sin(uTime * 1.4 + aSeed.x * 48.0);
  vAlpha = uOpacity * ap * twinkle * (0.68 + shade * 0.26 + catchL * 0.2) * (1.0 - depthSoft * 0.35);
  vSoft = 0.16 + depthSoft * 0.38;
}`;

export const carouselPartFrag = /* glsl */ `
varying vec3 vCol;
varying float vAlpha;
varying float vSoft;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = 1.0 - smoothstep(vSoft, 1.0, r);
  if(a < 0.015) discard;
  gl_FragColor = vec4(vCol, a * vAlpha);
}`;
