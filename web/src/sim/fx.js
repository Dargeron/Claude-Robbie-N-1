// Whole-number maths for the dive. No floating point result ever reaches the state, so a dive is
// the same on every machine. Positions: 256 per pixel, 4096 per tile. Angles: 4096 per turn,
// 0 = up, clockwise.
import { SIN_Q, ATAN } from './tables.js'

export const ONE = 256, TILE = 4096, TURN = 4096, HALF = 2048, QUARTER = 1024
export const div = (a, b) => Math.trunc(a / b)
export const norm = a => a & 4095
export const fromDeg = d => norm(div((((d % 360) + 360) % 360) * TURN + 180, 360))
export function isin(a) {
  a &= 4095
  if (a <= 1024) return SIN_Q[a]
  if (a <= 2048) return SIN_Q[2048 - a]
  if (a <= 3072) return -SIN_Q[a - 2048]
  return -SIN_Q[4096 - a]
}
export const dirX = a => isin(a)
export const dirY = a => -isin(a + 1024)
export function mulTrig(v, t) {
  const p = v * t
  return p >= 0 ? div(p + 8192, 16384) : -div(-p + 8192, 16384)
}
export function angleOf(dx, dy) {
  const u = dx, v = -dy
  if (u === 0 && v === 0) return 0
  const au = Math.abs(u), av = Math.abs(v)
  const a = au <= av ? ATAN[div(au * 1024, av)] : QUARTER - ATAN[div(av * 1024, au)]
  if (u >= 0 && v >= 0) return norm(a)
  if (u >= 0) return norm(HALF - a)
  if (v < 0) return norm(HALF + a)
  return norm(TURN - a)
}
export const angleDiff = (a, b) => ((b - a + HALF) & 4095) - HALF
export function isqrt(n) {
  if (n <= 0) return 0
  let x = Math.floor(Math.sqrt(n))
  while (x * x > n) x--
  while ((x + 1) * (x + 1) <= n) x++
  return x
}
export const dist = (dx, dy) => isqrt(dx * dx + dy * dy)
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v

export class Rng {
  constructor(seed, stream = 0) {
    this.s = (seed ^ 0x9E3779B9 ^ ((stream & 0xFFFF) << 16) ^ (stream >> 16)) >>> 0
    if (this.s === 0) this.s = 0x6D2B79F5
    for (let i = 0; i < 8; i++) this.next()
  }
  next() {
    let x = this.s
    x = (x ^ (x << 13)) >>> 0
    x = (x ^ (x >>> 17)) >>> 0
    x = (x ^ (x << 5)) >>> 0
    return (this.s = x)
  }
  below(n) { return this.next() % n }
  between(lo, hi) { return hi <= lo ? lo : lo + this.below(hi - lo + 1) }
}
