// Every hard surface aboard. The models say where they are worn and where dirt collects (vertex
// masks from tools/blender/kit.py); this decides what is under the paint. Bounced light comes
// from tools/blender/bake.py: eight groups of lamps, each switchable, mixed here.
import * as THREE from 'three'
const C = (r, g, b) => new THREE.Color(r, g, b)
//          paint                metal  rough chip edge rust grime drip normals  tiles depth extras
const DEFS = {
  wall:     [C(.135,.185,.165),   0,   .46, .50, 1.0, .85, .85, .75, 'paint',  .9, .55],
  crown:    [C(.10,.135,.125),    0,   .55, .58, 1.0, .90, 1.0, .80, 'paint',  .9, .55],
  green:    [C(.060,.105,.092),   0,   .34, .44, 1.15,.45, .75, .25, 'paint', 1.6, .40],
  dark:     [C(.030,.034,.037),   0,   .42, .46, 1.2, .55, .70, .20, 'cast',  1.7, .45],
  floor:    [C(.060,.066,.066),   0,   .52, .62, .9,  .60, .85, 0,   'paint', 1.2, .40, { treads: 1, wet: .9 }],
  pool:     [C(.30,.185,.028),    0,   .50, .66, 1.1, .95, 1.0, .70, 'paint', 1.4, .50, { wet: .4 }],
  steel:    [C(.26,.255,.245),    .92, .40, .30, .8,  .55, .80, .30, 'brushed',2.2,.35],
  grate:    [C(.16,.155,.145),    .80, .50, .45, 1.0, .80, .80, 0,   'cast',  3.0, .30],
  brass:    [C(.43,.27,.095),     1,   .32, .20, 1.6, 0,   .85, .15, 'brushed',2.4,.20, { metal: C(.88,.62,.27), metalRough: .18, patina: .55 }],
  copper:   [C(.36,.155,.085),    1,   .40, .22, 1.2, 0,   .85, .20, 'cast',  2.4, .22, { metal: C(.90,.45,.28), patina: .9 }],
  bronze:   [C(.24,.15,.065),     1,   .38, .30, 1.5, 0,   .75, 0,   'cast',  3.0, .30, { metal: C(.82,.57,.28), metalRough: .22, patina: .5 }],
  red:      [C(.30,.016,.010),    0,   .38, .55, 1.5, .15, .55, 0,   'cast',  2.6, .30],
  rust:     [C(.105,.048,.026),   .25, .82, .55, 1.0, 1.0, .80, .80, 'cast',  1.8, .80],
  rubber:   [C(.012,.012,.013),   0,   .70, 0,   0,   0,   .50, 0,   'cast',  2.5, .30],
  oilskin:  [C(.15,.095,.018),    0,   .36, .16, 1.0, 0,   .85, .35, 'leather',3.0,.40, { metal: C(.10,.075,.03), primer: C(.12,.08,.025) }],
  slate:    [C(.030,.032,.036),   0,   .38, .12, .5,  0,   .60, .10, 'cast',  1.4, .35, { metal: C(.2,.2,.21) }],
  black:    [C(.010,.009,.008),   0,   .24, .14, .8,  0,   .50, 0,   'paint', 3.0, .15, { metal: C(.12,.09,.07) }],
  enamel_g: [C(.020,.062,.052),   0,   .22, -.12, .9, 0,   .30, 0,   'paint', 2.0, .08, { metal: C(.25,.24,.22), primer: C(.03,.03,.03) }],
  enamel_k: [C(.012,.012,.013),   0,   .22, -.12, .9, 0,   .30, 0,   'paint', 2.0, .08, { metal: C(.25,.24,.22), primer: C(.03,.03,.03) }],
  inlay:    [C(.86,.70,.42),      .55, .38, 0,   0,   0,   .25, 0,   'brushed',3.0,.08],
  signal:   [C(.72,.045,.015),    0,   .35, 0,   0,   0,   .25, 0,   'cast',  3.0, .08],
  char:     [C(.008,.007,.006),   0,   .85, .2,  1,   .2,  .4,  0,   'cast',  6.0, 1.0],
  stone:    [C(.055,.055,.058),   0,   .90, .2,  .8,  0,   .7,  0,   'cast',  5.0, 1.0, { metal: C(.13,.13,.13) }],
  porcelain:[C(.56,.53,.45),      0,   .14, .10, .6,  0,   .80, .20, 'paint', 3.0, .08, { metal: C(.08,.07,.06), primer: C(.1,.08,.07) }],
  coffee:   [C(.018,.008,.003),   0,   .05, 0,   0,   0,   0,   0,   'paint', 1.0, 0],
  leather:  [C(.060,.025,.011),   0,   .50, .30, 1.0, 0,   .60, 0,   'leather',5.0,.60, { metal: C(.25,.14,.07), primer: C(.13,.065,.03), soft: 1 }],
  fabric:   [C(.055,.062,.042),   0,   .95, .15, .8,  0,   .70, 0,   'weave', 6.0, .80, { metal: C(.17,.16,.12), primer: C(.1,.1,.075), soft: 1 }],
  linen:    [C(.30,.27,.215),     0,   .95, .10, .6,  0,   .85, .40, 'weave', 7.0, .60, { metal: C(.35,.32,.26), primer: C(.3,.26,.19), soft: 1 }],
  wood:     [C(.110,.050,.020),   0,   .48, .36, 1.1, 0,   .75, .20, 'wood',  .9,  .28, { metal: C(.22,.125,.062), primer: C(.14,.07,.032), soft: 1, grain: 1 }],
}
export const shared = {
  uL: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uEnvLum: { value: 1 }, uTime: { value: 0 }, uWater: { value: -.30 }, uSens: { value: 9 },
  uProbe: { value: new THREE.Vector3(0, 1.7, 0) }, uSeaGlow: { value: new THREE.Vector3(.02, .10, .11) }, uRip: { value: null },
}
let tex = {}
export async function loadTextures(url) {
  const L = new THREE.TextureLoader()
  await Promise.all(['surface', 'paint_n', 'cast_n', 'brushed_n', 'leather_n', 'weave_n', 'wood_n', 'wood', 'tread', 'tread_n'].map(async n => {
    const t = await L.loadAsync(url('tex/' + n + '.webp')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; tex[n] = t
  }))
}
const VPARS = `
attribute vec4 aMask; varying vec4 vMask; varying vec3 vOP; varying vec3 vON; varying vec3 vWP;
#ifdef BAKED
attribute vec4 aL0; attribute vec4 aL1; varying vec4 vL0; varying vec4 vL1;
#endif
`, VMAIN = `
vMask = aMask; vOP = position; vON = normal; vWP = (modelMatrix * vec4(position, 1.0)).xyz;
#ifdef BAKED
vL0 = aL0; vL1 = aL1;
#endif
`
const FPARS = `
varying vec4 vMask; varying vec3 vOP; varying vec3 vON; varying vec3 vWP;
uniform vec3 uL[8]; uniform float uEnvLum, uTime, uWater, uSens; uniform vec3 uProbe, uSeaGlow; uniform vec3 uAmb[6];
#ifdef BAKED
varying vec4 vL0; varying vec4 vL1;
#endif
uniform vec3 kPrimer, kMetal, kRust, kDirt; uniform float kPaintMetal, kPaintRough, kMetalRough, kChip, kEdge, kRusty, kGrime, kDrip, kWet, kNTiles, kNDepth, kPatina, kGlow; uniform vec3 kPaint;
uniform sampler2D tSurf, tDetail;
#ifdef TREADS
uniform sampler2D tTread, tTreadN;
#endif
#ifdef GRAIN
uniform sampler2D tGrain;
#endif
float gOpen; vec3 gBaked;
// one look per direction that matters: most surfaces face mostly one way
vec4 tri3(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 w){ vec4 r = vec4(0.0); if (w.x > .02) r += textureGrad(t, p.zy, dx.zy, dy.zy) * w.x; if (w.y > .02) r += textureGrad(t, p.xz, dx.xz, dy.xz) * w.y; if (w.z > .02) r += textureGrad(t, p.xy, dx.xy, dy.xy) * w.z; return r; }
vec3 parallax(vec3 d){           // the reflection was photographed from the middle of the room: bend it to fit where we stand
  vec3 p = vWP; if (p.z > 5.3) return d;
  float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), c = dot(p.xz, p.xz) - 27.0; float t = 1e3;
  if (a > 1e-5) t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;
  if (d.y > 1e-4) t = min(t, (4.6 - p.y) / d.y); else if (d.y < -1e-4) t = min(t, (-.02 - p.y) / d.y);
  return normalize(p + d * max(t, .05) - uProbe);
}
`
const SURF = `
vec3 on = normalize(vON); vec3 w3 = pow(abs(on), vec3(5.0)); w3 *= step(vec3(.02) * (w3.x + w3.y + w3.z), w3); w3 /= (w3.x + w3.y + w3.z); vec3 gx = dFdx(vOP), gy = dFdy(vOP);
const float TL = 0.55; vec3 pp = vOP * TL + vMask.b * 7.31;
vec4 sA = tri3(tSurf, pp, gx * TL, gy * TL, w3);
vec3 qq = vOP * TL * 0.27; vec4 lo = tri3(tSurf, qq, gx * TL * .27, gy * TL * .27, w3);
float run = texture2D(tSurf, vec2((vOP.x + vOP.z) * TL * 1.7, vOP.y * TL * 0.10)).r * (1.0 - w3.y);
float wearM = vMask.r * kEdge; gOpen = vMask.g;
float hurt = sA.g * 0.62 + lo.g * 0.38 + wearM * 0.55 + (lo.r - 0.5) * 0.25;
float lim = 1.22 - kChip * 0.62; float bare = smoothstep(lim, lim + 0.045, hurt); float prim = smoothstep(lim - 0.055, lim - 0.02, hurt);
bare = max(bare, sA.a * step(0.55, lo.b) * smoothstep(0.2, 0.7, kChip) * 0.45);
vec3 pc = kPaint * (1.0 + (vMask.b - 0.5) * 0.24) * (0.78 + 0.40 * lo.r) * (0.92 + 0.16 * sA.b);
#ifdef GRAIN
{ vec2 gu = w3.y > .5 ? vOP.xz : (w3.x > w3.z ? vOP.zy : vOP.xy); if (abs(on.y) > .5) gu = gu.yx; float gr = texture2D(tGrain, gu.yx * vec2(.9, 1.6) + vMask.b * 3.1).r; pc *= .72 + .50 * gr; }
#endif
pc = mix(pc, vec3(0.045, 0.115, 0.085), kPatina * smoothstep(0.42, 0.72, lo.g + (1.0 - gOpen) * 0.45) * (1.0 - bare));
float rm = clamp(kRusty * smoothstep(0.34, 0.66, sA.r * 0.5 + lo.g * 0.5 + (1.0 - gOpen) * 0.35), 0.0, 1.0);
vec3 mc = mix(kMetal * (0.8 + 0.4 * sA.b), kRust * (0.55 + 1.1 * sA.b), rm);
vec3 col = mix(pc, kPrimer * (0.7 + 0.5 * sA.b), prim * (1.0 - kPaintMetal)); col = mix(col, mc, bare);
#ifdef SOFT
float met = 0.0; float rgh = kPaintRough + (lo.r - .5) * .25 + bare * .15;
#else
float met = mix(kPaintMetal * (1.0 - prim * 0.2), 1.0 - rm, bare);
float rgh = mix(kPaintRough + (lo.r - 0.5) * 0.34 + (sA.b - 0.5) * 0.14, mix(kMetalRough + (sA.r - 0.5) * 0.28, 0.92, rm), bare);
#endif
float dd = clamp((1.0 - gOpen) * 1.35 - 0.12 + (lo.g - 0.5) * 0.5, 0.0, 1.0) * kGrime;
float streak = smoothstep(0.52, 0.86, run) * kDrip * smoothstep(0.35, 0.7, lo.r + (1.0 - gOpen) * 0.3);
col = mix(col, mix(kRust * 0.55, kDirt, 0.45), streak * 0.75); col = mix(col, kDirt, dd * 0.88);
rgh = mix(rgh, 0.86, max(dd * 0.8, streak * 0.5)); met *= 1.0 - dd * 0.75;
vec3 dn = tri3(tDetail, vOP * kNTiles + vMask.b, gx * kNTiles, gy * kNTiles, w3).xyz;
vec2 tn = (dn.xy * 2.0 - 1.0) * kNDepth;
#ifdef TREADS
{ vec2 tuv = vOP.xz * 0.95; tn += (texture2D(tTreadN, tuv).xy * 2.0 - 1.0) * w3.y; float h = texture2D(tTread, tuv).r; float pol = h * smoothstep(0.35, 0.6, lo.r);
  col = mix(col, kMetal * 0.85, pol * 0.55); rgh = mix(rgh, 0.33, pol * 0.7); met = mix(met, 1.0, pol * 0.6); col *= mix(0.55, 1.0, max(h, 0.35)); }
#endif
float pud = kWet * smoothstep(0.50, 0.63, lo.r * 0.6 + sA.r * 0.4) * w3.y; col *= 1.0 - pud * 0.55; rgh = mix(rgh, 0.045, pud); tn *= 1.0 - pud * 0.9;
tn += vec2(dFdx(prim), dFdy(prim)) * 0.35 * (1.0 - bare);
diffuseColor.rgb = col;
`
const NORM = `
{ vec3 ax = w3.x > w3.y && w3.x > w3.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); vec3 tv = normalize(vVMat * ax); vec3 T = normalize(tv - normal * dot(tv, normal)), Bt = cross(normal, T); normal = normalize(normal + T * tn.x + Bt * tn.y); }
`
const LIGHT = `
{
  #ifdef BAKED
    vec4 a0 = vL0 * vL0 * uSens, a1 = vL1 * vL1 * uSens;
    gBaked = uL[0] * a0.x + uL[1] * a0.y + uL[2] * a0.z + uL[3] * a0.w + uL[4] * a1.x + uL[5] * a1.y + uL[6] * a1.z + uL[7] * a1.w;
    vec3 dirN = normalize(on); vec3 wn = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix); gBaked *= clamp(1.0 + dot(wn - dirN, vec3(0.0, .8, 0.0)) + dot(wn - dirN, normalize(vec3(.4,.2,.3))) * .5, .55, 1.5);
  #else
    vec3 wn = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix); vec3 n2 = wn * wn;
    gBaked = n2.x * (wn.x > 0.0 ? uAmb[0] : uAmb[1]) + n2.y * (wn.y > 0.0 ? uAmb[2] : uAmb[3]) + n2.z * (wn.z > 0.0 ? uAmb[4] : uAmb[5]);
    gBaked *= mix(.25, 1.0, gOpen);
  #endif
  irradiance += gBaked * PI;
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    float lumB = dot(gBaked, vec3(.3, .55, .15)); float occ = clamp(lumB / uEnvLum, .02, 1.6); occ = mix(occ, 1.0, .25 * step(vWP.z, 5.2)) * mix(.3, 1.0, gOpen);
    radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * occ;
  #endif
}
`
const OUT = `
if (vWP.y < uWater && dot(vWP.xz, vWP.xz) < 3.6) {          // under the pool's skin
  float dep = uWater - vWP.y; vec2 cq = vWP.xz * 2.3 + vWP.y * .6; float t = uTime * .55;
  float c1 = abs(sin(cq.x * 3.1 + t + sin(cq.y * 2.3 - t * .7) * 1.4)), c2 = abs(sin(cq.y * 3.7 - t * 1.1 + sin(cq.x * 2.1 + t) * 1.3)); float ca = pow(1.0 - min(c1, c2), 9.0);
  vec3 ab = exp(-dep * vec3(1.9, .55, .48)); outgoingLight = outgoingLight * ab * (1.0 + ca * 1.6 * exp(-dep * .9)) + uSeaGlow * (1.0 - exp(-dep * 1.1));
}
outgoingLight += diffuseColor.rgb * kGlow;
#include <opaque_fragment>
`
const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapRotation * reflectVec', 'envMapRotation * parallax(reflectVec)')
const cache = {}
export function surface(name, baked) {
  const key = name + (baked ? '+' : ''); if (cache[key]) return cache[key]
  let d = DEFS[name]; if (!d) { console.warn('no surface called ' + name); d = DEFS.steel }
  const x = d[11] || {}, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 })
  m.name = name
  const u = {
    ...shared, uAmb: { value: Array.from({ length: 6 }, () => new THREE.Vector3(.05, .05, .05)) }, kPaint: { value: d[0] }, kPaintMetal: { value: d[1] }, kPaintRough: { value: d[2] }, kChip: { value: d[3] }, kEdge: { value: d[4] }, kRusty: { value: d[5] }, kGrime: { value: d[6] }, kDrip: { value: d[7] },
    kNTiles: { value: d[9] }, kNDepth: { value: d[10] }, kPrimer: { value: x.primer || C(.20, .062, .030) }, kMetal: { value: x.metal || C(.42, .40, .37) }, kRust: { value: C(.17, .052, .014) }, kDirt: { value: C(.013, .010, .007) }, kMetalRough: { value: x.metalRough ?? .34 }, kWet: { value: x.wet || 0 }, kPatina: { value: x.patina || 0 }, kGlow: { value: 0 },
    tSurf: { value: tex.surface }, tDetail: { value: tex[d[8] + '_n'] }, tTread: { value: tex.tread }, tTreadN: { value: tex.tread_n }, tGrain: { value: tex.wood },
  }
  m.defines = { ...m.defines, ...(baked && { BAKED: 1 }), ...(x.treads && { TREADS: 1 }), ...(x.soft && { SOFT: 1 }), ...(x.grain && { GRAIN: 1 }) }
  m.userData.u = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS + 'varying mat3 vVMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VMAIN + 'vVMat = mat3(modelViewMatrix);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying mat3 vVMat;\n' + FPARS).replace('#include <envmap_physical_pars_fragment>', env)
      .replace('#include <color_fragment>', SURF).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh, .045, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(met, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', NORM).replace('#include <lights_fragment_maps>', LIGHT).replace('#include <opaque_fragment>', OUT)
  }
  m.customProgramCacheKey = () => 'surf' + JSON.stringify(m.defines)
  return cache[key] = m
}
export const allSurfaces = cache
