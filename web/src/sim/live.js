// A dive as it happens, with a hand on the cable. The rules steer; the operator can brake, haul him
// home along the way he came, or ping. Pings are heard by more than the operator.
import { World, RUNNING, JELLY, EEL, LURKER, SHELL } from './world.js'
import { Vm, MOVE, STOP } from './program.js'
import { TILE, HALF, angleOf, norm } from './fx.js'
export const RATE = 16                  // ticks a second: slow enough to listen
export class Live extends World {
  constructor(room, rules, seed) { super(room, seed); this.vm = new Vm(rules); this.path = [[this.robbie.x, this.robbie.y]]; this.strain = .25; this.lever = 1; this.snapped = false; this.home = false; this.at = 0; this.out = 0 }
  get over() { return this.result !== RUNNING || this.snapped || this.home }
  beat(lever) {
    if (this.over) return
    this.lever = lever
    if (lever < 0) { this.commit = 0; this.hold = 0 }
    else if (this.commit === 0 && this.hold === 0 && this.tick % 3 === 0) this.apply(this.vm.think(this))
    const wants = this.act === MOVE, r = this.robbie
    if (lever === 0 && wants) this.act = STOP
    this.step()
    if (lever === 0 && wants) this.act = MOVE
    // the cable
    const held = this.bodies.some(b => b.alive && b.state === 1 && b.kind !== JELLY && this.distTo(b) < 2.2 * TILE)
    if (lever === 0) this.strain += wants ? .0105 : -.01
    else if (lever < 0) this.strain += held ? .035 : this.strain < .62 ? .02 : -.01
    else this.strain += this.moving ? (.28 - this.strain) * .1 : (.12 - this.strain) * .1
    this.strain = Math.max(.05, this.strain)
    if (this.strain >= 1 && !this.over) { this.snapped = true; this.cause = 'snap' }
  }
  moveRobbie() {
    const r = this.robbie
    if (this.lever >= 0) { super.moveRobbie(); const p = this.path[this.path.length - 1]; if (Math.abs(p[0] - r.x) + Math.abs(p[1] - r.y) > 200) this.path.push([r.x, r.y]); this.out = this.path.length; return }
    this.moving = true; let go = 2
    while (go-- > 0 && this.path.length > 1) this.path.pop()
    const p = this.path[this.path.length - 1]; if (p[0] !== r.x || p[1] !== r.y) r.angle = norm(angleOf(p[0] - r.x, p[1] - r.y) + HALF)
    r.x = p[0]; r.y = p[1]; this.out = this.path.length
    if (this.path.length <= 1) this.home = true
  }
  ping() {
    for (const b of this.bodies) {
      if (!b.alive) continue; const d = this.distTo(b)
      if (b.kind === EEL && d < 10 * TILE) { b.state = 1; b.timer = 85; this.ev('eel_hears', { src: b.index }) }
      if (b.kind === LURKER && b.state === 0 && d < 7 * TILE) { b.state = 1; b.timer = b.windup + 6; b.glow = 40 * 256; this.ev('lurker_wakes', { src: b.index }) }
      if (b.kind === JELLY && d < 4 * TILE && b.state === 0) { b.angle = angleOf(b.x - this.robbie.x, b.y - this.robbie.y); b.timer = 40 }
    }
    this.ev('ping')
  }
}
