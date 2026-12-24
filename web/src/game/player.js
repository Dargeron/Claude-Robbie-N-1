// You. Weight, a head that lags a little behind your eyes, hands that reach about two metres.
import * as THREE from 'three'
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export class Player {
  constructor(cam, W) {
    this.cam = cam; this.p = W.pos('spawn'); this.v = V(0, 0, 0); this.yaw = Math.PI; this.pitch = -.05; this.h = .62; this.want = 1.66; this.bob = 0; this.lean = 0; this.shake = 0; this.kick = V(0, 0, 0); this.keys = {}; this.t = 0; this.stepAt = 0; this.recoil = 0; this.lock = 0
    const at = n => W.pos(n), box = (m, w, d, o = 0) => { const e = new THREE.Euler().setFromRotationMatrix(W.marks[m], 'YXZ'); return { x: W.pos(m).x, z: W.pos(m).z, a: e.y, w: w / 2, d: d / 2 } }
    this.circ = [[at('crane_lever').x * .97, at('crane_lever').z * .97, .30]]
    const pol = (r, deg) => [r * Math.cos(deg * Math.PI / 180), -r * Math.sin(deg * Math.PI / 180)]
    const rb = (r, deg, w, d) => { const [x, z] = pol(r, deg); return { x, z, a: (deg - 90) * Math.PI / 180, w: w / 2, d: d / 2 } }
    this.circ = [[...pol(2.95, 48), .27]]
    this.box = [rb(4.62, 90, 3.95, 1.0), rb(4.25, 182, 2.4, 1.05), rb(4.42, 15, 1.62, .92), rb(2.95, 26, .9, .56), rb(4.35, -27, 1.55, .66), rb(5.0, 212, 1.2, .4), rb(4.95, -9, .5, .5), rb(4.95, -52, 1.8, .4), { x: -1.18, z: 10.65, a: 0, w: .45, d: 1.0 }]
  }
  look(dx, dy) { if (this.lock > 0) return; const s = .0021 * (this.zoom || 1); this.yaw -= dx * s; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * s, -1.45, 1.4) }
  collide(p) {
    const R = .24
    for (const [x, z, r] of this.circ) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), n = r + R; if (d < n && d > 1e-4) { p.x = x + dx / d * n; p.z = z + dz / d * n } }
    for (const b of this.box) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = p.x - b.x, dz = p.z - b.z; let u = dx * c - dz * s, w = dx * s + dz * c; const qu = b.w + R, qw = b.d + R; if (Math.abs(u) < qu && Math.abs(w) < qw) { if (qu - Math.abs(u) < qw - Math.abs(w)) u = Math.sign(u) * qu; else w = Math.sign(w) * qw; p.x = b.x + u * c + w * s; p.z = b.z - u * s + w * c } }
    const r = Math.hypot(p.x, p.z), inHall = p.z < 4.95 || r < 4.9
    if (p.z > 8.75) { const dx = p.x, dz = p.z - 10.55, d = Math.hypot(dx, dz); if (d > 1.72 && !(Math.abs(p.x) < .5 && p.z < 9.2)) { p.x = dx / d * 1.72; p.z = 10.55 + dz / d * 1.72 } else if (p.z < 9.0) p.x = THREE.MathUtils.clamp(p.x, -.42, .42) }
    else if (p.z > 4.72 && Math.abs(p.x) < .8 && r > 4.72) p.x = THREE.MathUtils.clamp(p.x, -.42, .42)
    else if (r > 4.92) { p.x *= 4.92 / r; p.z *= 4.92 / r }
    const lim = 2.12 + R; if (r < lim && r > 1e-3) { p.x *= lim / r; p.z *= lim / r }
  }
  update(dt, A) {
    const k = this.keys; this.t += dt; this.lock = Math.max(0, this.lock - dt)
    const run = k.ShiftLeft || k.ShiftRight, f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (this.stickY || 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (this.stickX || 0), l = Math.max(1, Math.hypot(f, s)), crouch = k.ControlLeft || k.KeyC
    const sp = (this.lock > 0 ? 0 : crouch ? 1.0 : run ? 3.1 : 1.75) / l, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = (-sy * f + cy * s) * sp, wz = (-cy * f - sy * s) * sp, g = 1 - Math.exp(-dt * (f || s ? 8 : 10))
    this.v.x += (wx - this.v.x) * g; this.v.z += (wz - this.v.z) * g; const ox = this.p.x, oz = this.p.z; this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; this.collide(this.p)
    const mv = Math.hypot(this.p.x - ox, this.p.z - oz); this.bob += mv; const stride = run ? .92 : .72
    if (this.bob - this.stepAt > stride) { this.stepAt = this.bob; this.recoil = 1; const r = Math.hypot(this.p.x, this.p.z), gr = r < 2.78 && this.p.z < 5; A?.hit((gr ? 'grate' : 'step') + Math.floor(Math.random() * (gr ? 2 : 4)), { body: 1, v: (run ? .5 : .28) * (gr ? .8 : 1), vary: .16, wet: .8 }) }
    this.recoil *= Math.exp(-dt * 9); this.want = crouch ? 1.05 : 1.66; if (this.rise !== undefined) { this.rise = Math.min(1, this.rise + dt / 3.4); const e = this.rise * this.rise * (3 - 2 * this.rise); this.h = .62 + (this.want - .62) * e; if (this.rise >= 1) this.rise = undefined } else if (this.up) this.h += (this.want - this.h) * Math.min(1, dt * 7)
    this.shake = Math.max(0, this.shake - dt * .75); const q = this.shake * this.shake, n = (a, b) => Math.sin(this.t * a + b) * .6 + Math.sin(this.t * a * 1.73 + b * 3) * .4
    this.lean += ((-s * .010 * (run ? 1.7 : 1)) - this.lean) * Math.min(1, dt * 5); const ph = this.bob / stride * Math.PI, w = Math.min(1, Math.hypot(this.v.x, this.v.z) / 1.6)
    const c = this.cam; c.position.set(this.p.x + Math.cos(this.yaw) * Math.sin(ph) * .016 * w + n(31, 1) * q * .05, this.h + Math.abs(Math.cos(ph)) * .024 * w - this.recoil * .012 + Math.sin(this.t * 1.35) * .0045 + n(37, 2) * q * .05, this.p.z - Math.sin(this.yaw) * Math.sin(ph) * .016 * w)
    c.rotation.set(this.pitch + Math.sin(this.t * 1.35 + .6) * .0022 + n(27, 4) * q * .035, this.yaw + n(23, 5) * q * .03, this.lean + Math.sin(ph) * .0035 * w + n(29, 6) * q * .05, 'YXZ'); c.updateMatrixWorld()
  }
}
