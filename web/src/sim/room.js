// A sector of the abyss, read from a .room file: one JSON header, a line with ---, then the grid.
import { TILE, div } from './fx.js'
export const WATER = 0, ROCK = 1, GATE = 2

export class Room {
  constructor(text) {
    const cut = text.indexOf('\n---\n')
    const H = this.header = JSON.parse(text.slice(0, cut))
    const lines = text.slice(cut + 5).split('\n').filter(l => l.trim() !== '')
    this.id = H.id; this.title = H.name || H.id
    this.energy = Math.trunc(H.energy ?? 6000); this.heading = Math.trunc(H.start_heading ?? 90)
    this.cpu = Math.trunc(H.cpu ?? 10)
    this.h = lines.length; this.w = Math.max(...lines.map(l => l.length))
    this.tiles = new Uint8Array(this.w * this.h); this.exits = new Uint8Array(this.w * this.h)
    this.sx = 1; this.sy = 1
    this.jellies = []; this.lurkers = []; this.eels = []; this.plants = []; this.lures = []; this.bonuses = []; this.shells = []; this.gates = []
    let ex = 0, ey = 0, n = 0
    const lists = { J: this.jellies, L: this.lurkers, H: this.eels, p: this.plants, o: this.lures, '*': this.bonuses, K: this.shells, G: this.gates }
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = lines[y][x] ?? '#'
      if (c === '#') this.tiles[y * this.w + x] = ROCK
      else if (c === 'G') this.tiles[y * this.w + x] = GATE
      if (c === 'S') { this.sx = x; this.sy = y }
      if (c === 'E') { this.exits[y * this.w + x] = 1; ex += x; ey += y; n++ }
      if (lists[c]) lists[c].push({ x, y })
    }
    this.ex = div(ex * TILE + div(n * TILE, 2), n); this.ey = div(ey * TILE + div(n * TILE, 2), n)
  }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? ROCK : this.tiles[y * this.w + x] }
  isExit(x, y) { return !(x < 0 || y < 0 || x >= this.w || y >= this.h) && this.exits[y * this.w + x] === 1 }
  variation(k, d) { return Math.trunc(this.header.variation?.[k] ?? d) }
  gate(k, d) { return Math.trunc(this.header.gate?.[k] ?? d) }
}
