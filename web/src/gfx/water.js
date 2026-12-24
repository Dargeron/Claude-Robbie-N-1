// The moon pool: a real little sheet of water. Waves are simulated; anything that touches it makes them.
import * as THREE from 'three'
import { shared } from './surface.js'
const N = 128, R = 1.80
export class Pool {
  constructor(scene) {
    this.a = new Float32Array(N * N); this.b = new Float32Array(N * N); this.px = new Uint8Array(N * N * 4); this.mask = new Uint8Array(N * N)
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1; this.mask[y * N + x] = u * u + v * v < .97 ? 1 : 0 }
    this.tex = new THREE.DataTexture(this.px, N, N); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.acc = 0
    this.rt = new THREE.WebGLRenderTarget(896, 504, { type: THREE.HalfFloatType }); this.cam = new THREE.PerspectiveCamera(); this.pv = new THREE.Matrix4()
    this.u = { tN: { value: this.tex }, tR: { value: this.rt.texture }, pv: { value: this.pv }, t: shared.uTime, on: { value: 1 } }
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
      vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `varying vec3 w; uniform sampler2D tN, tR; uniform mat4 pv; uniform float t; 
        void main(){ vec2 uv = w.xz / ${(R * 2).toFixed(2)} + .5; vec4 s = texture2D(tN, uv); vec2 g = (s.xy - .5) * 1.1;
          g += .016 * vec2(sin(w.x * 5. + t * .9 + sin(w.z * 3. + t * .5)), sin(w.z * 5.7 - t * .8 + sin(w.x * 3.4 - t * .6))) + .008 * vec2(sin(w.x * 17. - t * 1.9 + w.z * 9.), sin(w.z * 19. + t * 2.1 - w.x * 7.));
          vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(cameraPosition - w); float c = max(dot(n, v), .02), F = .02 + .98 * pow(1. - c, 5.);
          vec4 q = pv * vec4(w + vec3(g.x, 0., g.y) * .55, 1.); vec3 r = texture2D(tR, clamp(q.xy / q.w * .5 + .5, .002, .998)).rgb;
          float foam = smoothstep(.10, .5, length(s.xy - .5) * 2.) ; gl_FragColor = vec4(min(r, vec3(12.)) * F + vec3(.010, .05, .05) * foam, .08 + .55 * F + foam * .15); }` })
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1.79, 96).rotateX(-Math.PI / 2), m); this.mesh.position.y = shared.uWater.value; this.mesh.renderOrder = 5; scene.add(this.mesh); this.calm = 0
  }
  poke(x, z, r, amp) {
    const cx = (x / R + 1) * N / 2, cy = (z / R + 1) * N / 2, q = r / R * N / 2
    for (let y = Math.max(1, cy - q * 2 | 0); y < Math.min(N - 1, cy + q * 2); y++) for (let i = Math.max(1, cx - q * 2 | 0); i < Math.min(N - 1, cx + q * 2); i++) { const d = ((i - cx) ** 2 + (y - cy) ** 2) / (q * q); if (this.mask[y * N + i]) this.a[y * N + i] += amp * Math.exp(-d * 1.6) }
    this.calm = 0
  }
  update(dt) {
    this.acc += dt; if (this.calm > 6) return; let n = 0
    while (this.acc > 1 / 90 && n++ < 3) {
      this.acc -= 1 / 90; const { a, b, mask } = this
      for (let y = 1; y < N - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++) if (mask[i]) b[i] = ((a[i - 1] + a[i + 1] + a[i - N] + a[i + N]) * .5 - b[i]) * .988
      this.a = b; this.b = a
    }
    if (this.acc > .05) this.acc = 0
    let e = 0; const a = this.a, p = this.px
    for (let y = 1; y < N - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++) { const gx = a[i + 1] - a[i - 1], gy = a[i + N] - a[i - N]; e += gx * gx + gy * gy; p[i * 4] = Math.max(0, Math.min(255, 127.5 + gx * 420)); p[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + gy * 420)); p[i * 4 + 3] = 255 }
    this.tex.needsUpdate = true; this.calm = e < 1e-4 ? this.calm + dt : 0
  }
  /** The room upside down, for the water to show. */
  reflect(r, scene, cam, hide) {
    const h = shared.uWater.value, c = this.cam; if (cam.position.z > 5 || cam.position.y < h) return
    const e = cam.matrixWorld.elements; c.matrixAutoUpdate = false; const M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * h, 0, 0, 1, 0, 0, 0, 0, 1), F = new THREE.Matrix4().makeScale(1, -1, 1)
    c.matrixWorld.copy(M).multiply(cam.matrixWorld).multiply(F); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.matrixWorldAutoUpdate = false
    // clip everything under the water
    const pl = this.pl ||= new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); pl.constant = -h + .01; const pc = pl.clone().applyMatrix4(c.matrixWorldInverse), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(pc.normal.x) + P[8]) / P[0], (Math.sign(pc.normal.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); const cp = new THREE.Vector4(pc.normal.x, pc.normal.y, pc.normal.z, pc.constant); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w
    this.pv.copy(cam.projectionMatrix).multiply(c.matrixWorldInverse)
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); this.mesh.visible = false; const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.shadowMap.autoUpdate = au; hide.forEach((o, i) => o.visible = vis[i]); this.mesh.visible = true
  }
}
