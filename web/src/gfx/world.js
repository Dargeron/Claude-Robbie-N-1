// Unpacks the station and its parts from the baker's file, and answers "how much light is here?"
import * as THREE from 'three'
import { surface, shared } from './surface.js'

export class World3 {
  constructor(json, bin) {
    this.json = json; this.parts = {}; this.marks = {}; shared.uSens.value = json.sens
    const f32 = (o, n) => new Float32Array(bin, o, n), fix = (T, o, n) => new T(bin, o, n)
    for (const e of json.parts) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(f32(e.pos, e.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(fix(Int16Array, e.nor, e.n * 4), 4, true))
      g.setAttribute('aMask', new THREE.BufferAttribute(fix(Uint8Array, e.col, e.n * 4), 4, true))
      if (e.lm !== undefined) { const ib = new THREE.InterleavedBuffer(fix(Uint16Array, e.lm, e.n * 8), 8); g.setAttribute('aL0', new THREE.InterleavedBufferAttribute(ib, 4, 0, true)); g.setAttribute('aL1', new THREE.InterleavedBufferAttribute(ib, 4, 4, true)) }
      g.setIndex(new THREE.BufferAttribute(fix(Uint32Array, e.idx, e.i), 1)); (this.parts[e.name] ||= []).push({ g, mat: e.mat })
    }
    for (const n in json.marks) this.marks[n] = new THREE.Matrix4().fromArray(json.marks[n])
    this.probes = json.probes.map(p => ({ p: new THREE.Vector3(...p.p), l: p.l }))
  }
  pos(n) { return new THREE.Vector3().setFromMatrixPosition(this.marks[n]) }
  station() {
    const root = new THREE.Group(); this.solid = []
    for (const { g, mat } of this.parts.station) { const m = new THREE.Mesh(g, surface(mat, true)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m); this.solid.push(m) }
    return root
  }
  /** A moving part. special: material name -> material, for faces, bulbs and glass. */
  part(name, special = {}) {
    const o = new THREE.Group(); o.name = name
    if (!this.parts[name]) throw new Error('no part ' + name)
    const amb = Array.from({ length: 6 }, () => new THREE.Vector3(.1, .1, .1)); o.userData.amb = amb
    for (const { g, mat } of this.parts[name]) {
      const m = new THREE.Mesh(g, special[mat] || surface(mat, false)); m.castShadow = m.receiveShadow = true
      if (!special[mat]) m.onBeforeRender = (r, s, c, ge, material) => { const u = material.userData.u; if (u) { u.uAmb.value = amb; u.kGlow.value = o.userData.glow || 0; material.uniformsNeedUpdate = true } }
      o.add(m)
    }
    return o
  }
  place(o, mark) { this.marks[mark].decompose(o.position, o.quaternion, o.scale); return o }
  /** Light in the air at a point, mixed from the nearest probes with the lamps as they are now. */
  ambient(p, out) {
    let ws = 0; const W = this._w ||= new Float32Array(this.probes.length), room = p.z > 8.8 ? 2 : p.z > 5.1 ? 1 : 0
    this.probes.forEach((q, i) => { const r = q.p.z > 8.8 ? 2 : q.p.z > 5.1 ? 1 : 0, d = q.p.distanceToSquared(p); const w = r === room || d < 1 ? 1 / (d * d + .02) : 0; W[i] = w; ws += w })
    const L = shared.uL.value
    for (let f = 0; f < 6; f++) out[f].set(0, 0, 0)
    this.probes.forEach((q, i) => { const w = W[i] / ws; if (w < .004) return; for (let f = 0; f < 6; f++) for (let k = 0; k < 8; k++) out[f].addScaledVector(L[k], q.l[f][k] * w) })
  }
}
