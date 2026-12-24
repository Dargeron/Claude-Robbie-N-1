// The lens: haze round every lamp, glow, film response, grain. No overlays: only what a camera does.
import * as THREE from 'three'
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const mk = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o })
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad)
    const T = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...T, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.haze = new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: false })
    this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: false })); this.ups = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: false }))
    this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(float x, float y){ vec3 c = texture2D(t, vUv + vec2(x, y) * px).rgb; c = min(c, vec3(60.0)); return first > .5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * .12) : c; }
      void main(){ vec3 c = s(0.,0.) * .125 + (s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.)) * .125 + (s(-2.,0.) + s(2.,0.) + s(0.,-2.) + s(0.,2.)) * .0625 + (s(-2.,-2.) + s(2.,-2.) + s(-2.,2.) + s(2.,2.)) * .03125; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
    this.up = mk(`varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; uniform float k;
      void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; c += texture2D(t, vUv + vec2(x, y) * px).rgb * w; } gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, c, k), 1.0); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .62 } })
    this.NB = 12; this.NS = 5
    const V = n => Array.from({ length: n }, () => new THREE.Vector4())
    this.fog = mk(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 iPV; uniform vec3 eye; uniform vec4 bP[12]; uniform vec4 bC[12]; uniform vec4 sP[5]; uniform vec4 sD[5]; uniform vec4 sC[5]; uniform float dens, t;
      float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float d = texture2D(tD, vUv).r; vec4 w = iPV * vec4(vUv * 2. - 1., d * 2. - 1., 1.); w /= w.w; vec3 r = w.xyz - eye; float L = length(r); r /= max(L, 1e-4); L = min(L, 24.);
        if (eye.z + r.z * L < -5.25) L = min(L, max(0., (-5.25 - eye.z) / r.z));
        vec3 c = vec3(0.);
        for (int i = 0; i < 12; i++) { if (bC[i].w <= 0.) continue; vec3 q = eye - bP[i].xyz; float b = dot(r, q), cc = sqrt(max(dot(q, q) - b * b, 1e-4)); cc = max(cc, bP[i].w); float a = (atan((L + b) / cc) - atan(b / cc)) / cc; c += bC[i].rgb * a * bC[i].w; }
        ivec2 ip = ivec2(gl_FragCoord.xy) & 3; int bx = ip.x ^ ip.y; float j = (float(((bx & 1) << 3) | ((ip.y & 1) << 2) | (bx & 2) | ((ip.y & 2) >> 1)) + .5) / 16.;
        for (int i = 0; i < 5; i++) { if (sC[i].w <= 0.) continue;
          // where the ray crosses the beam's cone
          vec3 co = eye - sP[i].xyz, D = sD[i].xyz; float k2 = sD[i].w * sD[i].w, dv = dot(r, D), cv = dot(co, D); float A = dv * dv - k2, B = 2. * (dv * cv - dot(r, co) * k2), Cc = cv * cv - dot(co, co) * k2; float disc = B * B - 4. * A * Cc; if (disc < 0.) continue;
          float sq = sqrt(disc), t0 = (-B - sq) / (2. * A), t1 = (-B + sq) / (2. * A); if (t0 > t1) { float z = t0; t0 = t1; t1 = z; }
          bool g0 = cv + t0 * dv > 0., g1 = cv + t1 * dv > 0.; float a0, a1; bool inside = cv / max(length(co), 1e-4) > sD[i].w;
          if (inside) { a0 = 0.; a1 = L; if (t0 > 0. && g0) a1 = min(a1, t0); if (t1 > 0. && g1) a1 = min(a1, t1); } else { if (g0 && g1) { a0 = t0; a1 = t1; } else if (g0) { a0 = -1e5; a1 = t0; if (dv > 0.) { a0 = t0; a1 = L; } } else if (g1) { a0 = t1; a1 = L; } else continue; }
          a0 = max(a0, 0.); a1 = min(a1, L); if (a1 <= a0) continue;
          float st = (a1 - a0) / 9.; vec3 acc = vec3(0.);
          for (int s = 0; s < 9; s++) { float x = a0 + (float(s) + j) * st; vec3 p = eye + r * x; vec3 v = p - sP[i].xyz; float l2 = dot(v, v), cs = dot(v, D) / sqrt(l2); float e = smoothstep(sD[i].w, mix(sD[i].w, 1., .55), cs); float nz = .45 + 1.1 * n3(p * 2.1 + vec3(t * .05, -t * .11, t * .04)); acc += e * nz / (l2 + .06); }
          c += sC[i].rgb * acc * st * sC[i].w; }
        gl_FragColor = vec4(c * dens, 1.); }`, { tD: { value: this.main.depthTexture }, iPV: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, bP: { value: V(12) }, bC: { value: V(12) }, sP: { value: V(5) }, sD: { value: V(5) }, sC: { value: V(5) }, dens: { value: .0040 }, t: { value: 0 } })
    this.fin = mk(`varying vec2 vUv; uniform sampler2D tC, tB, tH; uniform vec2 res; uniform float t, expo, shake, blink, dead; 
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 agx(vec3 v){ const mat3 A = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956); const mat3 I = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859);
        const mat3 O = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405); const mat3 Z = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187);
        v = I * (A * v); v = clamp((log2(max(v, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
        float l = dot(v, vec3(.2126, .7152, .0722)); v = pow(max(v, 0.), vec3(1.22)); v = mix(vec3(l), v, 1.18); return clamp(Z * pow(max(O * v, 0.), vec3(2.2)), 0., 1.); }
      void main(){ vec2 c = vUv - .5; float r2 = dot(c, c); vec2 o = c * r2 * .010;
        vec3 s = vec3(texture2D(tC, vUv - o).r, texture2D(tC, vUv).g, texture2D(tC, vUv + o).b);
        { vec2 hp = 1. / vec2(textureSize(tH, 0)); vec3 hz = vec3(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) hz += texture2D(tH, vUv + (vec2(x, y) - 1.5) * hp).rgb; s += hz / 16.; } vec3 b = texture2D(tB, vUv).rgb; s = mix(s, b, .055) + b * vec3(.020, .012, .008);
        s *= expo * (1. - .62 * smoothstep(.08, .62, r2)); s = agx(s);
        s = pow(s, vec3(1. / 2.2)); s = mix(s, s * s * (3. - 2. * s), .18); float g = h(gl_FragCoord.xy + fract(t) * 517.) + h(gl_FragCoord.yx + fract(t * 1.7) * 311.) - 1.; float lum = dot(s, vec3(.3, .6, .1)); s += g * .030 * (1. - lum * .7);
        float lid = smoothstep(blink * .62 - .06, blink * .62 + .02, .5 - abs(c.y) + c.x * c.x * .25 * blink); s *= mix(1., lid, step(.001, blink));
        gl_FragColor = vec4(s, 1.); }`, { tC: { value: this.main.texture }, tB: { value: this.ups[0].texture }, tH: { value: this.haze.texture }, res: { value: new THREE.Vector2() }, t: { value: 0 }, expo: { value: 1 }, blink: { value: 0 }, shake: { value: 0 }, dead: { value: 0 } })
  }
  size(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h); this.haze.setSize(w >> 1, h >> 1); let a = w, b = h
    this.mips.forEach((m, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); if (i < 5) this.ups[i].setSize(a, b) })
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam) }
  render(scene, cam, t) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam)
    const F = this.fog.uniforms; F.iPV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); F.eye.value.setFromMatrixPosition(cam.matrixWorld); F.t.value = t; this.draw(this.fog, this.haze)
    let src = this.main.texture, w = this.w, h = this.h
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); u.first.value = i ? 0 : 1; this.draw(this.down, m); src = m.texture; w = m.width; h = m.height })
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms, s = i === 4 ? this.mips[5] : this.ups[i + 1]; u.t.value = s.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / s.width, 1 / s.height); this.draw(this.up, this.ups[i]) }
    this.fin.uniforms.t.value = t; this.draw(this.fin, null)
  }
}
