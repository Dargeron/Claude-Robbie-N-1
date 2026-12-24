// The orders Robbie understands, and the interpreter that follows them. Text form, one rule a line:
//   move_towards beacon if not hostile_near 4
import { TILE, HALF, QUARTER, fromDeg, angleOf, norm } from './fx.js'

export const ACTIONS = {
  move: 'heading', move_towards: ['beacon', 'light', 'open_water'], keep_distance: ['2', '4', '6'], follow_wall: ['left', 'right'],
  stop: null, shoot: null, lamp: ['on', 'off'], turn: ['left', 'right'], drop_flare: null,
}
export const CONDITIONS = {
  hostile_near: ['2', '4', '6'], wall_ahead: null, wall_behind: null, valve_open: null, valve_shut: null, energy_below: ['25', '50', '75'],
  executing: 'rule', beacon_seen: null, stuck: null, hit: null, heard: null,
}
export function parse(text) {
  const rules = []
  for (let line of text.split('\n')) {
    const t = line.split('#')[0].trim().split(/\s+/).filter(Boolean)
    if (!t.length) continue
    const r = { action: t[0], param: '', cond: '', condParam: '', negate: false }
    if (!(r.action in ACTIONS)) throw new Error('unknown order ' + r.action)
    let i = 1
    if (ACTIONS[r.action] && t[i] !== 'if') r.param = t[i++]
    if (t[i] === 'if') {
      i++
      if (t[i] === 'not') { r.negate = true; i++ }
      r.cond = t[i++]
      if (!(r.cond in CONDITIONS)) throw new Error('unknown condition ' + r.cond)
      if (CONDITIONS[r.cond]) r.condParam = t[i++]
    }
    rules.push(r)
  }
  return rules
}
export const IDLE = 0, MOVE = 1, STOP = 2, SHOOT = 3, FLARE = 4
const HYST = 12 * 256

export class Vm {
  constructor(rules) { this.rules = rules; this.last = -1; this.near = {}; this.trace = [] }
  think(w) {
    const checks = []
    let d = { act: IDLE, heading: w.robbie.angle, rule: -1, target: -1 }
    for (let i = 0; i < this.rules.length; i++) {
      const r = this.rules[i]
      if (!this.cond(r, i, w)) { checks.push(0); continue }
      const a = this.action(r, i, w)
      if (a === 'instant') { checks.push(2); continue }
      if (!a) { checks.push(1); continue }
      d = a; d.rule = i; checks.push(3); break
    }
    this.last = d.rule
    this.trace.push({ t: w.tick, rule: d.rule, checks })     // 0 condition false, 1 can't be done now, 2 setting, 3 chosen
    return d
  }
  cond(r, i, w) {
    if (!r.cond) return true
    let ok = false
    switch (r.cond) {
      case 'hostile_near': {
        const nh = w.nearestHostile()
        ok = nh[0] !== -1 && nh[1] <= +r.condParam * TILE + (this.near[i] ? HYST : 0)
        this.near[i] = ok; break
      }
      case 'wall_ahead': ok = w.wallAhead(); break
      case 'wall_behind': ok = w.wallBehind(); break
      case 'valve_open': ok = w.gateState === 0 && w.valveSensed(); break
      case 'valve_shut': ok = w.gateState !== 0 && w.valveSensed(); break
      case 'energy_below': ok = w.energyPercent() < +r.condParam; break
      case 'executing': ok = this.last === +r.condParam - 1; break
      case 'beacon_seen': ok = w.los(w.robbie.x, w.robbie.y, w.room.ex, w.room.ey); break
      case 'stuck': ok = w.stuck(); break
      case 'hit': ok = w.lastHit >= 0 && w.tick - w.lastHit <= 60; break
      case 'heard': ok = w.heard(); break
    }
    return r.negate ? !ok : ok
  }
  action(r, i, w) {
    const go = h => ({ act: MOVE, heading: h, target: -1 })
    switch (r.action) {
      case 'move': return go(fromDeg(parseInt(r.param)))
      case 'move_towards': {
        const h = r.param === 'beacon' ? angleOf(w.room.ex - w.robbie.x, w.room.ey - w.robbie.y) : r.param === 'light' ? w.lightHeading() : w.openWaterHeading()
        return h >= 0 ? go(h) : null
      }
      case 'keep_distance': {
        const nh = w.nearestHostile()
        if (nh[0] === -1 || nh[1] > +r.param * TILE + (this.last === i ? HYST : 0)) return null
        const b = w.bodies[nh[0]], away = angleOf(w.robbie.x - b.x, w.robbie.y - b.y)
        return { act: MOVE, heading: away, face: norm(away + HALF), target: -1 }
      }
      case 'follow_wall': return go(w.followWallHeading(r.param === 'left' ? -1 : 1))
      case 'stop': return { act: STOP, heading: w.robbie.angle, target: -1 }
      case 'shoot': { const t = w.shootTarget(); return t >= 0 ? { act: SHOOT, heading: w.robbie.angle, target: t } : null }
      case 'turn': return { act: MOVE, heading: norm(w.robbie.angle + (r.param === 'left' ? -QUARTER : QUARTER)), target: -1, hold: 16 }
      case 'drop_flare': return w.flaresLeft > 0 ? { act: FLARE, heading: w.robbie.angle, target: -1 } : null
      case 'lamp': w.lampOn = r.param === 'on'; return 'instant'
    }
    return null
  }
}
