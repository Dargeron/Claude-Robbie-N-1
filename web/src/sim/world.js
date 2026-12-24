// One dive, tick by tick (30 a second). A faithful translation of the original game's simulation;
// test/golden.mjs replays its recorded dives and compares fingerprints. Never change the order of
// anything here, or a constant, without expecting every sector to need tuning again.
import { ONE, TILE, TURN, HALF, QUARTER, div, norm, fromDeg, dirX, dirY, mulTrig, angleOf, angleDiff, isqrt, dist, clamp, Rng } from './fx.js'
import { WATER, ROCK, GATE } from './room.js'
import { Vm, IDLE, MOVE, STOP, SHOOT, FLARE } from './program.js'

export const RUNNING = 0, EXIT = 1, DESTROYED = 2, ENERGY = 3, TIMEOUT = 4
export const JELLY = 1, LURKER = 2, EEL = 3, SHELL = 4
export const RESULT = ['running', 'exit', 'destroyed', 'energy', 'timeout']
const R_RADIUS = 5 * 256, R_TURN = 68, PROX = 20 * 256, STEP = 512, REACH = R_RADIUS + 16 * 256
const J_RADIUS = 4 * 256, J_CHASE = 282, E_PATROL = 230, L_GLOW = 40 * 256
const mid = t => t * TILE + 2048

const SOCKET = { spotlight: 'lamp', floodlight: 'lamp', red_lamp: 'lamp', twin_screws: 'drive', silent_fins: 'drive', battery_bank: 'belly', reserve_cell: 'belly', plating: 'hull', insulated: 'hull', flares: 'tool', hydrophone: 'hatch' }
export function makeKit(ids = []) {
  const k = { range: 96 * ONE, half: 398, halo: 48 * ONE, red: false, speed: 256, reverse: 192, drain: 1, hp: 3, pct: 100, eelHear: 48 * ONE, reserve: false, insulated: false, flares: 0, laser: true, hydrophone: false }
  const used = {}, fit = []
  for (const id of ids) if (SOCKET[id] && !used[SOCKET[id]]) { used[SOCKET[id]] = 1; fit.push(id) }
  for (const s of fit.sort()) switch (s) {
    case 'spotlight': k.range = 160 * ONE; k.half = 199; break
    case 'floodlight': k.range = 56 * ONE; k.half = 1365; break
    case 'red_lamp': k.red = true; break
    case 'twin_screws': k.speed = 384; k.reverse = 288; k.drain = 2; k.eelHear = 96 * ONE; break
    case 'silent_fins': k.speed = 179; k.reverse = 134; k.eelHear = 0; break
    case 'battery_bank': k.pct = 140; break
    case 'reserve_cell': k.reserve = true; break
    case 'plating': k.hp = 5; break
    case 'insulated': k.insulated = true; break
    case 'flares': k.flares = 3; k.laser = false; break
    case 'hydrophone': k.hydrophone = true; break
  }
  if (fit.includes('plating')) { k.speed = div(k.speed * 9, 10); k.reverse = div(k.reverse * 9, 10) }
  return k
}
const body = (kind, o) => ({ kind, index: 0, x: 0, y: 0, angle: 0, radius: 0, hp: 1, alive: true, state: 0, timer: 0, timer2: 0, windup: 12, glow: 0, hx: 0, hy: 0, rng: null, ...o })

export class World {
  constructor(room, seed, kit = makeKit()) {
    this.room = room; this.kit = kit; this.tick = 0; this.bodies = []; this.events = []
    this.lampOn = true; this.invuln = 0; this.commit = 0; this.laserCd = 0; this.act = IDLE; this.actHeading = 0; this.actFace = -1; this.actRule = -1
    this.moving = false; this.result = RUNNING; this.cause = ''; this.hold = 0; this.reserveUsed = false; this.lastHit = -1; this.trail = []
    const vr = new Rng(seed, 1)
    this.robbie = body(0, { index: -1, x: mid(room.sx), y: mid(room.sy), angle: fromDeg(room.heading), radius: R_RADIUS, hp: kit.hp })
    this.energy = this.energyMax = div(room.energy * kit.pct, 100)
    this.flaresLeft = kit.flares; this.flares = []
    this.lureOut = room.lures.map(() => 0); this.lureSeen = room.lures.map(() => 0)
    this.bonusTaken = room.bonuses.map(() => 0); this.bonusSeen = room.bonuses.map(() => 0)
    this.gOpen = room.gate('open', 75); this.gClosing = room.gate('closing', 45); this.gClosed = room.gate('closed', 105); this.gateState = 0
    const pr = room.variation('gate_phase', 0)
    this.gatePhase = pr <= 0 ? 0 : vr.below(pr)
    const jit = room.variation('jelly_jitter_px', 0) * ONE
    const add = b => { b.index = this.bodies.length; this.bodies.push(b); return b }
    const jt = [...room.jellies]; jt.push(...this.scatter(vr, room.variation('jelly_scatter', 0)))
    jt.forEach((s, i) => {
      const b = add(body(JELLY, { radius: J_RADIUS, glow: 48 * 256, x: mid(s.x), y: mid(s.y) }))
      if (jit > 0) {
        const nx = b.x + vr.between(-jit, jit), ny = b.y + vr.between(-jit, jit)
        if (!this.hitsSolid(nx, ny, b.radius + ONE * 2)) { b.x = nx; b.y = ny }
      }
      b.rng = new Rng(seed, 100 + i); b.angle = b.rng.below(TURN); b.timer = 30 + b.rng.below(60)
    })
    room.lurkers.forEach((s, i) => add(body(LURKER, { radius: 6 * 256, x: mid(s.x), y: mid(s.y), rng: new Rng(seed, 200 + i), windup: vr.between(15, 20) })))
    room.eels.forEach((s, i) => {
      const b = add(body(EEL, { radius: 5 * 256, glow: 64 * 256, hx: mid(s.x), x: mid(s.x) }))
      let top = s.y, bot = s.y
      while (top > 0 && room.at(s.x, top - 1) === WATER) top--
      while (bot < room.h - 1 && room.at(s.x, bot + 1) === WATER) bot++
      b.y = mid(vr.between(top, bot)); b.rng = new Rng(seed, 300 + i); b.angle = vr.below(2) === 0 ? 0 : HALF
    })
    room.shells.forEach((s, i) => {
      const b = add(body(SHELL, { radius: 8 * 256, glow: 40 * 256, x: mid(s.x), y: mid(s.y), hx: mid(s.x), hy: mid(s.y), rng: new Rng(seed, 400 + i) }))
      b.angle = b.rng.below(TURN); b.timer = 40 + b.rng.below(60)
    })
    this.seen = new Uint8Array(room.w * room.h); this.seenLog = []
    this.updateGate(true); this.updateSeen()
  }
  scatter(vr, n) {
    const out = [], R = this.room, ex = div(R.ex, TILE), ey = div(R.ey, TILE)
    const cheb = (a, x, y) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y))
    for (let tries = 0; n > 0 && out.length < n && tries < n * 60; tries++) {
      const t = { x: vr.between(1, R.w - 2) }; t.y = vr.between(1, R.h - 2)
      if (R.at(t.x, t.y) !== WATER || R.isExit(t.x, t.y) || cheb(t, R.sx, R.sy) < 6 || cheb(t, ex, ey) < 3) continue
      if (out.some(o => cheb(o, t.x, t.y) < 2) || R.jellies.some(o => cheb(o, t.x, t.y) < 2)) continue
      out.push(t)
    }
    return out
  }
  // ---- tiles
  solid(x, y) { const t = this.room.at(x, y); return t === ROCK || (t === GATE && this.gateState === 2) }
  obstacle(x, y) { const t = this.room.at(x, y); return t === ROCK || (t === GATE && this.gateState !== 0) }
  circleRect(cx, cy, r, tx, ty) {
    const dx = cx - clamp(cx, tx * TILE, tx * TILE + TILE), dy = cy - clamp(cy, ty * TILE, ty * TILE + TILE)
    return dx * dx + dy * dy < r * r
  }
  hitsSolid(cx, cy, r) {
    for (let ty = div(cy - r, TILE); ty <= div(cy + r, TILE); ty++) for (let tx = div(cx - r, TILE); tx <= div(cx + r, TILE); tx++)
      if (this.solid(tx, ty) && this.circleRect(cx, cy, r, tx, ty)) return true
    return false
  }
  resolve(b) {
    let sx = 0, sy = 0; const r = b.radius
    for (let k = 0; k < 2; k++) {
      let moved = false
      const x0 = div(b.x - r, TILE), x1 = div(b.x + r, TILE), y0 = div(b.y - r, TILE), y1 = div(b.y + r, TILE)
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!this.solid(tx, ty)) continue
        const rx0 = tx * TILE, ry0 = ty * TILE, rx1 = rx0 + TILE, ry1 = ry0 + TILE
        const dx = b.x - clamp(b.x, rx0, rx1), dy = b.y - clamp(b.y, ry0, ry1), d2 = dx * dx + dy * dy
        if (d2 >= r * r) continue
        let px = 0, py = 0
        if (d2 === 0) {
          const l = b.x - rx0, ri = rx1 - b.x, u = b.y - ry0, dn = ry1 - b.y, m = Math.min(l, ri, u, dn)
          if (m === l) px = -(l + r); else if (m === ri) px = ri + r; else if (m === u) py = -(u + r); else py = dn + r
        } else {
          const d = isqrt(d2) || 1, pen = r - d
          px = div(dx * pen, d); py = div(dy * pen, d)
          if (px === 0 && py === 0) { px = Math.sign(dx); py = Math.sign(dy) }
        }
        b.x += px; b.y += py; sx += px; sy += py; moved = true
      }
      if (!moved) break
    }
    return [sx, sy]
  }
  // ---- sensing
  distTo(b) { return dist(b.x - this.robbie.x, b.y - this.robbie.y) }
  los(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, d = dist(dx, dy)
    if (d <= STEP) return true
    const n = div(d, STEP)
    for (let i = 1; i < n; i++) if (this.solid(div(ax + div(dx * i * STEP, d), TILE), div(ay + div(dy * i * STEP, d), TILE))) return false
    return true
  }
  inCone(x, y) { return Math.abs(angleDiff(this.robbie.angle, angleOf(x - this.robbie.x, y - this.robbie.y))) <= this.kit.half }
  lit(x, y) {
    const r = this.robbie
    return this.lampOn && dist(x - r.x, y - r.y) <= this.kit.range && this.inCone(x, y) && this.los(r.x, r.y, x, y)
  }
  sensed(b) {
    if (!b.alive) return false
    const d = this.distTo(b)
    if (d <= PROX) return true
    const glow = b.glow > 0 && d <= b.glow, lamp = this.lampOn && d <= this.kit.range && !(b.kind === LURKER && b.state !== 1)
    if (!glow && !lamp) return false
    if (!this.los(this.robbie.x, this.robbie.y, b.x, b.y)) return false
    return glow || this.inCone(b.x, b.y)
  }
  nearestHostile() {
    let best = -1, bd = -1
    for (const b of this.bodies) if (this.sensed(b)) { const d = this.distTo(b); if (best === -1 || d < bd) { best = b.index; bd = d } }
    return [best, bd]
  }
  overlaps(tx, ty) { return this.circleRect(this.robbie.x, this.robbie.y, this.robbie.radius, tx, ty) }
  ray(a, max) {
    const dx = dirX(a), dy = dirY(a)
    for (let i = 1; i <= div(max, STEP); i++) {
      const l = i * STEP, tx = div(this.robbie.x + mulTrig(l, dx), TILE), ty = div(this.robbie.y + mulTrig(l, dy), TILE)
      if (this.obstacle(tx, ty) && !this.overlaps(tx, ty)) return l
    }
    return max
  }
  wallAhead() { const a = this.robbie.angle; return this.ray(a, REACH) < REACH || this.ray(a - 256, REACH) < REACH || this.ray(a + 256, REACH) < REACH }
  wallBehind() { const a = norm(this.robbie.angle + HALF); return this.ray(a, REACH) < REACH || this.ray(a - 256, REACH) < REACH || this.ray(a + 256, REACH) < REACH }
  valveSensed() {
    const g = this.room.gates, r = this.robbie
    if (g.some(t => this.overlaps(t.x, t.y))) return false
    for (const t of g) {
      const cx = mid(t.x), cy = mid(t.y)
      if (Math.abs(angleDiff(r.angle, angleOf(cx - r.x, cy - r.y))) > QUARTER) continue
      if (dist(cx - r.x, cy - r.y) <= PROX + 2048 || this.lit(cx, cy)) return true
    }
    return false
  }
  stuck() { return this.trail.length >= 3 && dist(this.robbie.x - this.trail[0][0], this.robbie.y - this.trail[0][1]) < 6 * 256 }
  heard() { return this.kit.hydrophone && this.bodies.some(b => b.alive && (b.kind === EEL || b.kind === SHELL) && this.distTo(b) <= 128 * 256) }
  spotSensed(p, glow) {
    const r = this.robbie, cx = mid(p.x), cy = mid(p.y), d = dist(cx - r.x, cy - r.y)
    return (d <= glow && this.los(r.x, r.y, cx, cy)) || this.lit(cx, cy)
  }
  bonusSensed(i) { const p = this.room.bonuses[i]; return dist(mid(p.x) - this.robbie.x, mid(p.y) - this.robbie.y) <= PROX || this.spotSensed(p, 32 * 256) }
  lureSensed(i) { return !this.lureOut[i] && this.spotSensed(this.room.lures[i], 56 * 256) }
  lightHeading() {
    let bd = -1, ba = -1; const r = this.robbie, R = this.room
    const see = (x, y) => { const d = dist(x - r.x, y - r.y); if (bd === -1 || d < bd) { bd = d; ba = angleOf(x - r.x, y - r.y) } }
    for (const b of this.bodies) if (b.glow > 0 && this.sensed(b)) see(b.x, b.y)
    for (const p of R.plants) if (this.spotSensed(p, 40 * 256)) see(mid(p.x), mid(p.y))
    R.lures.forEach((p, i) => { if (this.lureSensed(i)) see(mid(p.x), mid(p.y)) })
    R.bonuses.forEach((p, i) => { if (!this.bonusTaken[i] && this.bonusSensed(i)) see(mid(p.x), mid(p.y)) })
    return ba
  }
  openWaterHeading() {
    let bs = -1, ba = this.robbie.angle
    for (let i = 0; i < 16; i++) {
      const a = norm(this.robbie.angle + i * 256), s = this.ray(a, 80 * ONE) * 4 - Math.abs(angleDiff(this.robbie.angle, a)) * 8
      if (s > bs) { bs = s; ba = a }
    }
    return ba
  }
  followWallHeading(side) {
    const a = this.robbie.angle, P = 40 * ONE, front = this.ray(a, P), diag = this.ray(a + side * 512, P), lat = this.ray(a + side * 1024, P)
    if (front < 18 * ONE || diag < 11 * ONE) return norm(a - side * 700)
    if (lat >= 30 * ONE && diag >= P) return norm(a + side * 500)
    const err = lat - 12 * ONE, conv = diag < P ? div(lat * 181, 128) - diag : 0
    return norm(a + side * clamp(div(err, 40) - div(conv, 24), -300, 300))
  }
  shootTarget() {
    if (!this.kit.laser || this.laserCd > 0 || this.energy < 200) return -1
    const nh = this.nearestHostile()
    if (nh[0] === -1 || nh[1] > 96 * 256) return -1
    const b = this.bodies[nh[0]]
    return this.los(this.robbie.x, this.robbie.y, b.x, b.y) ? nh[0] : -1
  }
  energyPercent() { return this.energyMax <= 0 ? 0 : div(this.energy * 100, this.energyMax) }
  ev(type, o = {}) { this.events.push({ t: this.tick, type, ...o }) }
  // ---- orders
  apply(d) {
    const r = this.robbie
    this.act = d.act; this.actHeading = d.heading; this.actFace = d.face ?? -1; this.actRule = d.rule
    if (this.act === SHOOT) {
      const b = this.bodies[d.target]
      if (b && b.alive) {
        const bounced = b.kind !== JELLY
        if (!bounced) { b.alive = false; b.glow = 0 }
        if (b.kind === SHELL) { if (b.state !== 1) this.ev('shell_angry', { src: b.index }); b.state = 1; b.timer = 240 }
        this.energy -= 200; this.commit = 6; this.laserCd = 30
        r.angle = angleOf(b.x - r.x, b.y - r.y)
        this.ev('laser', { target: b.index, bounced, x: b.x, y: b.y })
      }
      this.act = STOP
    } else if (this.act === FLARE) {
      if (this.flaresLeft > 0) { this.flaresLeft--; this.flares.push({ x: r.x, y: r.y, t: this.tick }); this.commit = 3; this.ev('flare') }
      this.act = STOP
    }
    this.hold = d.hold ?? 0
  }
  step() {
    if (this.result !== RUNNING) return
    const r = this.robbie
    this.updateGate(false)
    if (this.result === RUNNING) this.moveRobbie()
    if (this.result === RUNNING) this.creatures()
    this.energy -= 1 + (this.moving ? this.kit.drain : 0)
    if (this.energy <= 0 && this.kit.reserve && !this.reserveUsed && this.result === RUNNING) { this.reserveUsed = true; this.energy = div(this.energyMax * 15, 100); this.ev('reserve') }
    if (this.energy <= 0) { this.energy = 0; if (this.result === RUNNING) { this.result = ENERGY; this.cause = 'energy'; this.ev('energy_out') } }
    if (this.tick % 3 === 0) this.updateSeen()
    this.room.lures.forEach((p, i) => {
      if (this.lureOut[i]) return
      if (!this.lureSeen[i] && this.lureSensed(i)) { this.lureSeen[i] = 1; this.ev('lure_seen', { i }) }
      if (dist(mid(p.x) - r.x, mid(p.y) - r.y) <= 9 * 256) { this.lureOut[i] = 1; this.ev('lure_out', { i }) }
    })
    this.room.bonuses.forEach((p, i) => {
      if (this.bonusTaken[i] || this.result !== RUNNING) return
      if (!this.bonusSeen[i] && this.bonusSensed(i)) { this.bonusSeen[i] = 1; this.ev('bonus_seen', { i }) }
      if (dist(mid(p.x) - r.x, mid(p.y) - r.y) <= 10 * 256) { this.bonusTaken[i] = 1; this.ev('bonus', { i }) }
    })
    if (this.tick % 30 === 0) { this.trail.push([r.x, r.y]); if (this.trail.length > 3) this.trail.shift() }
    if (this.result === RUNNING && this.room.isExit(div(r.x, TILE), div(r.y, TILE))) { this.result = EXIT; this.cause = 'exit'; this.ev('exit') }
    this.tick++
    if (this.invuln > 0) this.invuln--
    if (this.laserCd > 0) this.laserCd--
    if (this.hold > 0) this.hold--
    if (this.result === RUNNING && this.tick >= 9000) { this.result = TIMEOUT; this.cause = 'timeout' }
  }
  updateGate(first) {
    if (!this.room.gates.length) return
    const p = (this.tick + this.gatePhase) % (this.gOpen + this.gClosing + this.gClosed)
    const s = p >= this.gOpen + this.gClosing ? 2 : p >= this.gOpen ? 1 : 0
    if (first || s === this.gateState) { this.gateState = s; return }
    this.gateState = s; this.ev('valve', { state: s })
    if (s === 2 && this.room.gates.some(g => this.circleRect(this.robbie.x, this.robbie.y, this.robbie.radius, g.x, g.y))) this.damage(3, 'valve', -1, false)
  }
  moveRobbie() {
    const r = this.robbie; this.moving = false
    if (this.commit > 0) { this.commit--; return }
    if (this.act !== MOVE) return
    const back = this.actFace >= 0, spd = back ? this.kit.reverse : this.kit.speed
    r.angle = norm(r.angle + clamp(angleDiff(r.angle, back ? this.actFace : this.actHeading), -R_TURN, R_TURN))
    const travel = back ? this.actHeading : r.angle
    const vx = mulTrig(spd, dirX(travel)), vy = mulTrig(spd, dirY(travel))
    r.x += vx; r.y += vy; this.moving = true
    const [px, py] = this.resolve(r)
    for (const b of this.bodies) {
      if (b.kind !== SHELL || !b.alive) continue
      let dx = r.x - b.x, dy = r.y - b.y, d = dist(dx, dy); const need = b.radius + r.radius
      if (d >= need) continue
      if (d <= 0) { dx = ONE; d = ONE }
      r.x = b.x + div(dx * need, d); r.y = b.y + div(dy * need, d); this.resolve(r)
    }
    if (px || py) {
      if (this.gateState === 2 && this.room.gates.some(g => this.circleRect(r.x, r.y, r.radius + ONE, g.x, g.y))) {
        if (this.invuln === 0) { this.ev('valve_sting'); if (!this.kit.insulated) this.damage(1, 'valve', -1, true); this.invuln = 10 }
        return
      }
      const pl = dist(px, py), into = -(vx * px + vy * py)
      if (pl > 0 && into * 100 > 85 * spd * pl) { this.ev('crash'); this.damage(1, 'wall', -1, true) }
    }
  }
  creatures() {
    for (const b of this.bodies) {
      if (!b.alive || this.result !== RUNNING) continue
      if (b.kind === JELLY) this.jelly(b); else if (b.kind === LURKER) this.lurker(b); else if (b.kind === EEL) this.eel(b); else this.shell(b)
    }
  }
  jelly(b) {
    const r = this.robbie, k = this.kit; let spd = 64
    const seen = !k.red && ((this.lampOn && this.distTo(b) <= k.halo && this.los(r.x, r.y, b.x, b.y)) || this.lit(b.x, b.y))
    let fl = null
    if (!seen) { let bd = 0; for (const f of this.flares) { if (this.tick - f.t >= 300) continue; const d = dist(f.x - b.x, f.y - b.y); if (d <= 64 * 256 && (!fl || d < bd) && this.los(b.x, b.y, f.x, f.y)) { fl = f; bd = d } } }
    if (seen) { b.state = 1; b.angle = angleOf(r.x - b.x, r.y - b.y); spd = J_CHASE }
    else if (fl) { b.state = 1; const dx = fl.x - b.x, dy = fl.y - b.y; if (dist(dx, dy) <= J_RADIUS) spd = 0; else { b.angle = angleOf(dx, dy); spd = J_CHASE } }
    else { b.state = 0; if (--b.timer <= 0) { b.angle = b.rng.below(TURN); b.timer = 60 + b.rng.below(60) } }
    const nx = b.x + mulTrig(spd, dirX(b.angle)), ny = b.y + mulTrig(spd, dirY(b.angle))
    if (this.hitsSolid(nx, ny, b.radius)) { if (b.state === 0) b.angle = b.rng.below(TURN) } else { b.x = nx; b.y = ny }
    if (b.timer2 > 0) b.timer2--
    if (b.timer2 === 0 && this.distTo(b) < b.radius + r.radius) { b.timer2 = 30; this.damage(1, 'jellyfish', b.index, true) }
  }
  lurker(b) {
    const d = this.distTo(b)
    if (b.state === 0) { b.glow = 0; if (d <= 34 * 256) { b.state = 1; b.timer = b.windup; b.glow = L_GLOW; this.ev('lurker_wakes', { src: b.index }) } }
    else if (b.state === 1) {
      if (--b.timer <= 0) { const hit = d <= 38 * 256; this.ev('lurker_strikes', { src: b.index, hit }); if (hit) this.damage(3, 'lurker', b.index, false); b.state = 2; b.timer = 120; b.glow = 0 }
    } else if (--b.timer <= 0) b.state = 0
  }
  eelSwim(b, a, spd) {
    const nx = b.x + mulTrig(spd, dirX(a)), ny = b.y + mulTrig(spd, dirY(a))
    if (this.hitsSolid(nx, ny, b.radius)) return false
    b.x = nx; b.y = ny; return true
  }
  eel(b) {
    const r = this.robbie
    if (b.state === 0) {
      if (this.moving && this.distTo(b) <= this.kit.eelHear && this.los(r.x, r.y, b.x, b.y)) { b.state = 1; b.timer = 75; this.ev('eel_hears', { src: b.index }); return }
      if (!this.eelSwim(b, b.angle, E_PATROL)) b.angle = norm(b.angle + HALF)
    } else if (b.state === 1) {
      b.angle = angleOf(r.x - b.x, r.y - b.y); this.eelSwim(b, b.angle, 384); b.timer--
      if (this.distTo(b) < b.radius + r.radius) { this.damage(2, 'eel', b.index, true); b.state = 2; b.timer = 90 }
      else if (b.timer <= 0) { b.state = 2; b.timer = 90 }
    } else {
      const dx = b.hx - b.x
      if (Math.abs(dx) > E_PATROL) this.eelSwim(b, angleOf(dx, 0), E_PATROL); else b.x = b.hx
      if (--b.timer <= 0 && b.x === b.hx) { b.state = 0; b.angle = b.rng.below(2) === 0 ? 0 : HALF }
    }
  }
  shell(b) {
    const r = this.robbie; let spd = 77
    if (b.state === 1) { b.angle = angleOf(r.x - b.x, r.y - b.y); spd = 307; if (--b.timer <= 0) { b.state = 0; b.timer = 60 } }
    else if (--b.timer <= 0) { b.angle = b.rng.below(TURN); b.timer = 60 + b.rng.below(90) }
    const nx = b.x + mulTrig(spd, dirX(b.angle)), ny = b.y + mulTrig(spd, dirY(b.angle))
    const strays = b.state === 0 && dist(nx - b.hx, ny - b.hy) > 48 * 256
    if (this.hitsSolid(nx, ny, b.radius) || strays) { if (b.state === 0) b.angle = strays ? angleOf(b.hx - b.x, b.hy - b.y) : b.rng.below(TURN) } else { b.x = nx; b.y = ny }
    if (b.timer2 > 0) b.timer2--
    if (b.state === 1 && b.timer2 === 0 && this.distTo(b) < b.radius + r.radius + ONE * 2) { b.timer2 = 30; this.damage(2, 'shellback', b.index, true) }
  }
  damage(n, why, src, respect) {
    if (this.result !== RUNNING || (respect && this.invuln > 0)) return
    const r = this.robbie; r.hp -= n; this.invuln = 30; this.lastHit = this.tick
    this.ev('damage', { n, cause: why, src, hp: r.hp })
    if (r.hp <= 0) { r.hp = 0; r.alive = false; this.result = DESTROYED; this.cause = why }
  }
  mark(x, y) {
    if (x < 0 || y < 0 || x >= this.room.w || y >= this.room.h) return
    const i = y * this.room.w + x
    if (!this.seen[i]) { this.seen[i] = 1; this.seenLog.push([this.tick, i]) }
  }
  updateSeen() {
    const r = this.robbie, k = this.kit
    for (let ty = div(r.y - PROX, TILE); ty <= div(r.y + PROX, TILE); ty++) for (let tx = div(r.x - PROX, TILE); tx <= div(r.x + PROX, TILE); tx++) this.mark(tx, ty)
    if (!this.lampOn) return
    for (let q = -4; q <= 4; q++) {
      const a = norm(r.angle + div(q * k.half, 4)), dx = dirX(a), dy = dirY(a)
      for (let i = 1; i <= div(k.range, 1024); i++) {
        const tx = div(r.x + mulTrig(i * 1024, dx), TILE), ty = div(r.y + mulTrig(i * 1024, dy), TILE)
        this.mark(tx, ty); if (this.solid(tx, ty)) break
      }
    }
  }
  hash() {
    const r = this.robbie; let h = 0x811C9DC5
    const v = [this.tick, r.x, r.y, r.angle, r.hp, this.energy, this.lampOn ? 1 : 0, this.gateState, this.act, this.actHeading, this.commit, this.invuln]
    for (const b of this.bodies) v.push(b.x, b.y, b.angle, b.state, b.timer, b.alive ? 1 : 0)
    for (const x of v) h = Math.imul(h ^ x, 0x01000193)
    return h >>> 0
  }
}

/** Run a dive to its end. Frames hold everything the scope needs to play it back. */
export function dive(room, rules, seed, kit) {
  const w = new World(room, seed, kit), vm = new Vm(rules), frames = [], hashes = []
  while (w.result === RUNNING) {
    if (w.commit === 0 && w.hold === 0 && w.tick % 3 === 0) w.apply(vm.think(w))
    w.step()
    const r = w.robbie
    frames.push({ x: r.x, y: r.y, a: r.angle, hp: r.hp, en: w.energy, lamp: w.lampOn, moving: w.moving, rule: w.actRule, gate: w.gateState,
      b: w.bodies.map(b => [b.x, b.y, b.angle, b.alive ? (b.glow > 0 ? 2 : 1) : 0, b.state, w.sensed(b)]) })
    if (w.tick % 30 === 0) hashes.push(w.hash())
  }
  return { room, rules, seed, frames, hashes, events: w.events, seen: w.seenLog, trace: vm.trace, result: RESULT[w.result], cause: w.cause, ticks: w.tick, hash: w.hash(), won: w.result === EXIT, bonus: w.bonusTaken }
}
