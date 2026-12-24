// The lamps. Eight baked groups, four real beams, and what each is doing right now: warming up,
// flickering, dying. Everything that glows reads its brightness from here.
import * as THREE from 'three'
import { shared } from './surface.js'
export const MAINS = 0, FLOOD = 1, DESK = 2, SEA = 3, POOL = 4, CABIN = 5, ALARM = 6, SCOPE = 7
const V = (r, g, b) => new THREE.Vector3(r, g, b)
const HUE = [V(1, .60, .27), V(1, .70, .40), V(1, .58, .24), V(.10, .62, .70), V(.10, .75, .72), V(1, .52, .20), V(1, .035, .012), V(.20, 1, .42)]
const GAIN = [.62, 2.6, 3.0, .50, 1.15, 1.9, .55, 1.0]
export class Rig {
  constructor(scene, W, post) {
    this.W = W; this.post = post; this.scene = scene
    this.want = [0, 0, 0, 1, 1, .5, 0, 0]; this.now = [0, 0, 0, 1, 1, .5, 0, 0]; this.flick = [0, 0, 0, 0, 0, 0, 0, 0]; this.sag = 0
    this.mats = HUE.map(c => new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }))
    this.bulbs = []
    const bulb = (g, p, s = 1) => { const m = new THREE.Mesh(W.parts.bulb[0].g, this.mats[g]); m.position.copy(p); m.scale.setScalar(s); scene.add(m); this.bulbs.push({ g, p, m }); return m }
    for (let i = 0; i < 6; i++) bulb(MAINS, W.pos('bulb_' + i))
    for (let i = 0; i < 2; i++) bulb(FLOOD, W.pos('flood_' + i).add(V(0, .035, 0)), 1.7)
    bulb(DESK, W.pos('desk_lamp').add(V(0, .02, 0)), .8); bulb(DESK, W.pos('chart_lamp').add(V(0, -.02, 0)), .8)
    bulb(CABIN, W.pos('cabin_lamp').add(V(0, -.05, 0)), 1); bulb(CABIN, W.pos('corridor_lamp').add(V(0, -.03, 0)), .7); bulb(ALARM, W.pos('alarm'), 1.1)
    const beam = (g, from, to, watts, deg, near, size) => {
      const l = new THREE.SpotLight(0xffffff, 0, 14, THREE.MathUtils.degToRad(deg), .65, 2); l.position.copy(from); l.target.position.copy(to); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = near; l.shadow.camera.far = 12; l.shadow.bias = -.0006; l.shadow.normalBias = .012; l.shadow.radius = 3; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true
      l.color.setRGB(HUE[g].x, HUE[g].y, HUE[g].z); l.userData = { g, I: watts / (4 * Math.PI) }; scene.add(l, l.target); return l
    }
    const f0 = W.pos('flood_0'), f1 = W.pos('flood_1'), dl = W.pos('desk_lamp'), cl = W.pos('chart_lamp')
    this.beams = [beam(FLOOD, f0, V(f0.x * .92, 0, f0.z * .92), 420, 56, .12, 2048), beam(FLOOD, f1, V(f1.x * .92, 0, f1.z * .92), 420, 56, .12, 2048), beam(DESK, dl, dl.clone().add(V(0, -1, -.53)), 26, 52, .06, 1024), beam(DESK, cl, W.pos('chart'), 26, 52, .06, 1024)]
    const h = this.head = new THREE.SpotLight(0xfff0d8, 0, 13, .52, .9, 2); h.castShadow = true; h.shadow.mapSize.set(1024, 1024); h.shadow.camera.near = .25; h.shadow.camera.far = 10; h.shadow.bias = -.001; h.shadow.normalBias = .02; h.shadow.radius = 4; scene.add(h, h.target)
    this.headOn = 1
    const hg = W.pos('hydro_gauge').add(V(-.02, .16, .05)); bulb(DESK, hg, .26); this.fill = new THREE.PointLight(0xffa050, 0, 2.6, 2); this.fill.position.copy(hg).add(V(-.06, .04, .16)); scene.add(this.fill)
  }
  shadowsDirty() { for (const b of this.beams) b.shadow.needsUpdate = true }
  /** What the wiring looks like at this instant. */
  update(dt, t) {
    const L = shared.uL.value
    for (let i = 0; i < 8; i++) {
      const up = this.want[i] > this.now[i]; this.now[i] += (this.want[i] - this.now[i]) * Math.min(1, dt * (up ? 7 : 11))
      let k = this.now[i]; const f = this.flick[i]
      if (f > 0) { this.flick[i] = Math.max(0, f - dt); const n = Math.sin(t * 61 + i) + Math.sin(t * 97.3 + i * 5) + Math.sin(t * 23.7); k *= n > .3 ? 1 : n > -.8 ? .35 : .05 }
      if (i < 3 || i === CABIN) k *= 1 - this.sag * (.5 + .1 * Math.sin(t * 37)) ; if (i === 0) k *= 1 + .015 * Math.sin(t * 100) + .02 * Math.sin(t * 7.3) * Math.sin(t * 3.1)
      if (i === ALARM) k *= .15 + .85 * Math.pow(Math.max(0, Math.sin(t * 3.2)), 2)
      if (i === SEA) k *= .85 + .15 * Math.sin(t * .31) * Math.sin(t * .13 + 1)
      if (i === POOL) k *= .9 + .1 * Math.sin(t * .9)
      const v = k * GAIN[i], warm = i < 3 || i === CABIN ? Math.min(1, .35 + .65 * k) : 1
      L[i].set(HUE[i].x * v, HUE[i].y * v * (.5 + .5 * warm), HUE[i].z * v * warm)
      const e = i === FLOOD ? 60 : i === ALARM ? 22 : 34; this.mats[i].color.setRGB(HUE[i].x * k * e, HUE[i].y * k * e * warm, HUE[i].z * k * e * warm); this['k' + i] = k
    }
    for (const b of this.beams) b.intensity = b.userData.I * GAIN[b.userData.g] * this['k' + b.userData.g] * 1.0
    this.fill.intensity = this.k2 * .85
    const F = this.post.fog.uniforms
    this.bulbs.forEach((b, i) => { if (i > 11) return; F.bP.value[i].set(b.m.position.x, b.m.position.y, b.m.position.z, .07); const g = b.g, k = this['k' + g]; F.bC.value[i].set(HUE[g].x, HUE[g].y, HUE[g].z, k * (g === FLOOD ? .8 : g === DESK ? .2 : g === ALARM ? 2.0 : g === CABIN ? .4 : .45)) })
    this.beams.concat(this.head).forEach((b, i) => { F.sP.value[i].set(b.position.x, b.position.y, b.position.z, 0); const d = this._d ||= new THREE.Vector3(); d.copy(b.target.position).sub(b.position).normalize(); F.sD.value[i].set(d.x, d.y, d.z, Math.cos(b.angle * .96)); F.sC.value[i].set(b.color.r, b.color.g, b.color.b, b.intensity * (i === 4 ? .05 : .30)) })
  }
  /** Photograph the room into the reflections. Called whenever the lamps change. */
  probe(r, hide) {
    if (!this.cube) { this.cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(.1, 60, this.cube); this.cam.position.copy(shared.uProbe.value); this.pm = new THREE.PMREMGenerator(r) }
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const hi = this.head.intensity; this.head.intensity = 0
    this.cam.update(r, this.scene); this.head.intensity = hi; hide.forEach((o, i) => o.visible = vis[i])
    const old = this.env; this.env = this.pm.fromCubemap(this.cube.texture, old); this.scene.environment = this.env.texture
    const g = [.27, 1.0, .02, .10, .03, .02, .05, .01]; let s = .012; const L = shared.uL.value; const A = this.amb ||= Array.from({ length: 6 }, () => new THREE.Vector3()); this.W.ambient(shared.uProbe.value, A); for (const a of A) s += (a.x * .3 + a.y * .55 + a.z * .15) / 6; shared.uEnvLum.value = s
  }
}
