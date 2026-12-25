import * as THREE from 'three'
import { loadTextures, shared } from './gfx/surface.js'
import { World3 } from './gfx/world.js'
import { Post } from './gfx/post.js'
import { Rig } from './gfx/rig.js'
import { Abyss } from './gfx/abyss.js'
import { Pool } from './gfx/water.js'
import { Audio } from './game/audio.js'
import { Player } from './game/player.js'
import { Game } from './game/game.js'
const Q = new URLSearchParams(location.search), asset = p => 'data/' + p, V = (x, y, z) => new THREE.Vector3(x, y, z)
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false; document.body.append(r.domElement); r.domElement.style.cssText = 'display:block;width:100vw;height:100vh;opacity:0;transition:opacity 1.2s'
// Packed data arrives gzipped; some hosts unpack it on the way, so look at the bytes, not the name.
const inflate = async p => { const x = await fetch(asset(p)); if (!x.ok) throw new Error(p + ' ' + x.status); const b = await x.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(b) }
const roomNames = ['dark', 'jellyfish', 'nursery', 'listeners', 'gallery', 'valve', 'lights', 'lock'], Z = window.PACKED ? '.gz' : ''
const [, j, b, rooms] = await Promise.all([loadTextures(asset), inflate('world.json' + Z).then(x => x.json()), inflate('world.bin' + Z).then(x => x.arrayBuffer()), Promise.all(roomNames.map(n => fetch(asset('rooms/' + n + '.txt')).then(x => x.text())))])
const W = new World3(j, b), scene = new THREE.Scene(), post = new Post(r), rig = new Rig(scene, W, post), A = new Audio(); const station = W.station(); scene.add(station); scene.background = new THREE.Color(.001, .010, .012)
const sea = new Abyss(W, scene), pool = new Pool(scene), cam = new THREE.PerspectiveCamera(68, 1, .035, 70); scene.add(cam); const player = new Player(cam, W)
const deep = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.004, .045, .048), toneMapped: false })); deep.position.y = -4; scene.add(deep)
const game = new Game({ W, scene, post, rig, A, sea, pool, cam, player, r, rooms: Object.fromEntries(roomNames.map((n, i) => [n, rooms[i]])) })
let scale = +(Q.get('scale') || 0) || Math.min(devicePixelRatio, 1.5)
const size = () => { const w = innerWidth, h = innerHeight, W2 = Math.max(320, Math.round(w * scale)), H2 = Math.max(180, Math.round(h * scale)); r.setSize(W2, H2, false); post.size(W2, H2); cam.aspect = w / h; cam.fov = w / h < 1.2 ? 80 : 68; cam.updateProjectionMatrix(); game.motes && (game.motes.u.sc.value = H2 / (2 * Math.tan(cam.fov * Math.PI / 360))) }
addEventListener('resize', size); size()
// ------------------------------------------------------------------ hands
let started = false, live = false; const el = r.domElement
const lock = () => { try { const p = el.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => el.requestPointerLock?.()?.catch?.(() => {})) } catch {} }
let wipe = 0; addEventListener('keyup', e => { if (e.code === 'Backspace') clearTimeout(wipe) })     // hold Backspace four seconds: forget everything, wake again
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Backspace') wipe = setTimeout(() => { try { localStorage.removeItem('robbie-descent') } catch {} ; location.reload() }, 4000); player.keys[e.code] = 1; if (e.code === 'KeyF') { game.headOff = !game.headOff; A.hit('click', { body: 1, v: .3 }) } if (e.code === 'KeyR') game.alt(); if (['Space', 'ArrowUp', 'ArrowDown', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault() }); addEventListener('keyup', e => { player.keys[e.code] = 0 }); addEventListener('blur', () => { player.keys = {}; game.up?.() }); addEventListener('contextmenu', e => e.preventDefault())
let drag = false
addEventListener('mousedown', e => { if (!live) return start(); if (document.pointerLockElement !== el) { lock(); drag = true } if (e.button === 0) game.down(); if (e.button === 2) game.alt() }); addEventListener('mouseup', e => { drag = false; if (e.button === 0) game.up() })
addEventListener('mousemove', e => { if (live && (document.pointerLockElement === el || drag)) game.move(cl(e.movementX), cl(e.movementY)) }); const cl = v => Math.max(-180, Math.min(180, v))
// fingers: left thumb walks, right thumb looks; a finger that lands on something takes hold of it
const T = {}; addEventListener('touchstart', e => { e.preventDefault(); if (!live) return start(); for (const t of e.changedTouches) { const left = t.clientX < innerWidth * .36 && !T.walk; if (left) T.walk = { id: t.identifier, x: t.clientX, y: t.clientY }; else if (!T.look) { T.look = { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now(), m: 0 }; if (game.focus && !game.focus.click) { game.down() } } else game.alt() } }, { passive: false })
addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (T.walk?.id === t.identifier) { player.stickX = Math.max(-1, Math.min(1, (t.clientX - T.walk.x) / 60)); player.stickY = Math.max(-1, Math.min(1, (T.walk.y - t.clientY) / 60)) } else if (T.look?.id === t.identifier) { const dx = t.clientX - T.look.x, dy = t.clientY - T.look.y; T.look.x = t.clientX; T.look.y = t.clientY; T.look.m += Math.abs(dx) + Math.abs(dy); game.move(dx * 1.9, dy * 1.9) } } }, { passive: false })
const end = e => { for (const t of e.changedTouches) { if (T.walk?.id === t.identifier) { T.walk = null; player.stickX = player.stickY = 0 } else if (T.look?.id === t.identifier) { const q = T.look; T.look = null; game.up(); if (q.m < 12 && performance.now() - q.t < 300 && (game.focus?.click || !game.focus && game.held)) { game.down(); game.up() } } } }; addEventListener('touchend', end); addEventListener('touchcancel', end)
// ------------------------------------------------------------------ waking up
async function start() { if (started) return; started = true; lock(); await A.start(); await boot() }
async function boot() { sea.paint(r); await game.build(); size(); rig.now = [0, 0, 0, 1, 1, .5, 0, 0]; rig.update(.016, 0); rig.probe(r, []); try { await r.compileAsync(scene, cam) } catch {} ; live = true; el.style.opacity = 1; window.live = true; if (game.save.woke && !Q.get('new')) { player.p.set(0, 0, 4.4); player.h = 1.66; player.up = 1; player.yaw = 0; wakeAt = -9 } else { player.yaw = -.30; player.pitch = .95; player.lock = 6.4; wakeAt = 0; game.after(5.6, () => { player.rise = 0; player.up = 1; A.hit('creak1', { at: W.pos('bunk'), v: .4 }) }) } }
el.addEventListener('webglcontextrestored', () => { sea.paint(r); rig.env = null; rig.cube = null; rig.shadowsDirty(); game.probeSoon = .1 })
let wakeAt = 0, last = performance.now(), T0 = 0, probeT = 0, slow = 0, fast = 0, frame = 0, coarse = false
export function tick(dt, draw = true) {
  T0 += dt; wakeAt += dt; shared.uTime.value = T0; sea.u.t.value = T0
  if (wakeAt < 6.4 && wakeAt >= 0) { player.pitch += (-.03 - player.pitch) * dt * .55; post.fin.uniforms.blink.value = wakeAt < 1.2 ? 1 : wakeAt < 2.2 ? 1 - .5 * Math.sin((wakeAt - 1.2) * Math.PI) : wakeAt < 2.8 ? 1 : Math.max(0, 1 - (wakeAt - 2.8) * .55 + .35 * Math.max(0, Math.sin(wakeAt * 4.2))) } else post.fin.uniforms.blink.value = 0
  player.update(dt, A); game.update(dt); rig.update(dt, T0); pool.update(dt); A.listen(cam)
  const lum = cam.position.z > 5.6 ? .25 : Math.max(rig.k0, 0) * .55 + rig.k1 * .45, want = 2.1 - 1.05 * lum; post.fin.uniforms.expo.value += (want - post.fin.uniforms.expo.value) * Math.min(1, dt * (want > post.fin.uniforms.expo.value ? .7 : 2.4))
  if (game.unit?.g.visible && (game.winding || game.state === 'coming' || Math.abs(game.swing.vx) + Math.abs(game.swing.vz) > .02 || Math.abs(game.unit.yv) > .05) || game.winding) { const n = frame % (coarse ? 6 : 2); if (n < 2) rig.beams[n].shadow.needsUpdate = true } if (frame % (coarse ? 4 : 1) === 0 && (game.held || game.carry || game.live || game.grab)) rig.beams[2].shadow.needsUpdate = rig.beams[3].shadow.needsUpdate = true
  if (game.dirtyProbe > 0) { game.dirtyProbe -= dt; if (game.dirtyProbe <= 0) game.probeSoon = .5 } probeT += dt; if (draw && (game.probeSoon > 0 || probeT > 14)) { if (game.probeSoon) game.probeSoon -= dt; if (!(game.probeSoon > 0)) { game.probeSoon = 0; probeT = 0; rig.probe(r, [sea.glass, pool.mesh, game.motes.o]) } }
  if (!draw) return; frame++; if (cam.position.z < 5.2 && cam.position.y > 0 && frame % (coarse ? 3 : 1) === 0) pool.reflect(r, scene, cam, [sea.glass, game.motes.o]); r.info.reset(); post.render(scene, cam, T0)
}
const loop = n => { requestAnimationFrame(loop); if (!live || window.manual) { last = n; return } const raw = (n - last) / 1000; last = n; const dt = Math.min(.05, raw); tick(dt)
  // keep it moving: give up sharpness before smoothness
  if (!Q.get('scale') && document.visibilityState === 'visible' && raw < 4) { if (raw > 1 / 42) { slow += raw; fast = 0 } else if (raw < 1 / 75) { fast += raw; slow = Math.max(0, slow - raw) } else { fast = 0; slow = Math.max(0, slow - raw * .5) } if (slow > 1.6 && !coarse && scale < 1) { coarse = true; slow = 0 } if (slow > 1.6 && scale > .5) { scale = Math.max(.5, scale * .85); slow = 0; size() } if (fast > 12 && scale < Math.min(devicePixelRatio, 1.5)) { scale = Math.min(Math.min(devicePixelRatio, 1.5), scale * 1.1); fast = 0; size() } } }
requestAnimationFrame(loop); window.G = { game, player, rig, post, scene, cam, A, tick, start, THREE, r, W, sea, pool, shared, stats: () => ({ scale, coarse }) }; window.ready = true; document.body.classList.add('ready')
