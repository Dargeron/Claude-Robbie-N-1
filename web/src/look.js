// A bench for looking at the station without playing: ?v=hall&s=on
import * as THREE from 'three'
import { loadTextures, shared } from './gfx/surface.js'
import { World3 } from './gfx/world.js'
import { Post } from './gfx/post.js'
import { Rig } from './gfx/rig.js'
import { Abyss } from './gfx/abyss.js'
import { Pool } from './gfx/water.js'
const url = p => 'data/' + p, q = new URLSearchParams(location.search)
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false
document.body.append(r.domElement); r.setSize(innerWidth, innerHeight)
const [, j, b] = await Promise.all([loadTextures(url), fetch(url('world.json')).then(x => x.json()), fetch(url('world.bin')).then(x => x.arrayBuffer())])
const W = new World3(j, b), scene = new THREE.Scene(), post = new Post(r), rig = new Rig(scene, W, post); scene.add(W.station()); post.size(innerWidth, innerHeight)
const sea = new Abyss(W, scene), pool = new Pool(scene); sea.u.bea.value[0].set(-3.4, -.6, -15, 1); sea.u.bea.value[1].set(5, .8, -21, 1)
scene.background = new THREE.Color(.002, .012, .015)
const dyn = []
const cam = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .04, 80); scene.add(cam)
const V = { hall: [[.6, 1.68, 4.3], [-.2, 1.45, -5]], west: [[1.8, 1.68, 1.2], [-5, 1.1, .5]], east: [[-1.9, 1.68, -1.6], [4, 1.2, .2]], console: [[-.3, 1.62, -3.0], [-.35, 1.1, -5]], chart: [[2.9, 1.7, -.3], [4.4, 1.0, -1.2]], up: [[1.8, 1.6, 2.4], [0, 4.2, -.6]], south: [[0, 1.68, -2.6], [.4, 1.3, 5]], cabin: [[1.2, 1.6, 11.2], [-1, .9, 9.6]], corridor: [[0, 1.6, 8.6], [0, 1.3, 0]], window: [[.35, 1.7, -3.3], [-.1, 1.8, -6]], robbie: [[-.9, 1.6, -2.0], [0, 1.45, 0]], board: [[-2.2, 1.62, -2.2], [-3.6, 1.35, -3.4]], rack: [[-1.0, 1.55, -3.75], [-1.18, 1.3, -4.6]], wheel: [[2.2, 1.6, -2.3], [3.5, 1.6, -3.8]], crane: [[2.9, 1.65, -2.6], [2.2, .9, -1.7]], floor: [[-2.6, 1.2, 2.4], [-3.4, 0, .6]] }

for (const [m, n] of [['flywheel','flywheel'],['crank','crank'],['main_switch','knife'],['valve_0','valve_wheel'],['valve_1','valve_wheel'],['valve_2','valve_wheel'],['valve_3','valve_wheel'],['ping','ping_handle'],['hydro','hydro_wheel'],['crane_lever','lever'],['release','release'],['drum','drum'],['drum','cable_wraps'],['sector','sector_wheel'],['chart','pen_gantry'],['phones','phones'],['bunk','mattress'],['bunk','blanket'],['hook_1','oilskin'],['hook_3','cap'],
 ['sock_0_a','act_left'],['sock_1_a','act_beacon'],['sock_1_c','con_near'],['sock_2_a','act_keep'],['sock_3_c','con_shut'],['sock_3_a','act_stop'],['sock_4_a','act_lampoff'],['sock_5_a','act_shoot'],['sock_4_c','con_energy'],
 ['peg_00','act_beacon'],['peg_01','act_light'],['peg_02','act_left'],['peg_03','act_right'],['peg_04','act_stop'],['peg_05','act_keep'],['peg_06','act_lampoff'],['peg_07','act_lampon'],['peg_08','act_shoot'],['peg_09','act_open'],['peg_12','con_near'],['peg_13','con_ahead'],['peg_14','con_shut'],['peg_15','con_energy'],['peg_16','con_hit'],['peg_17','con_stuck'],['peg_18','con_seen']]) { const o = W.place(W.part(n), m); scene.add(o); W.ambient(o.position, o.userData.amb); dyn.push(o) }
{ const B = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), toneMapped: false }); const add = (n, p, sp) => { const o = W.part(n, sp); o.position.set(...p); scene.add(o); dyn.push(o); return o }
  add('robbie', [0, 1.95, 0]); add('robbie_face', [0, 1.95, 0], { face: new THREE.MeshStandardMaterial({ color: 0x020304, roughness: .08 }) }); add('robbie_lamp', [0, 1.95, 0], { emit_lamp: B([1, .8, .5], 20) }); add('hook', [0, 1.95, 0]); for (let i = 0; i < 3; i++) add('robbie', [0, 3.95, 1.5 + i * .85]) }
window.R = { sea, pool, r, scene, cam, post, rig, W, shared, THREE }
window.shot = (v, s = 'on') => {
  rig.want = s === 'on' ? [1, 1, 1, 1, 1, .6, 0, .7] : s === 'dark' ? [0, 0, 0, 1, 1, .5, 0, 0] : [0, 0, .5, 1, 1, .3, 1, .5]; rig.now = [...rig.want]
  const [p, a] = V[v] || JSON.parse(v); cam.position.set(...p); cam.lookAt(...a); cam.updateMatrixWorld(); rig.head.position.copy(cam.position).add(new THREE.Vector3(.12, .14, 0)); rig.head.target.position.set(...a); rig.head.intensity = s === 'on' ? 2.5 : 14
  rig.update(.016, 2.2); for (const o of dyn) W.ambient(o.position, o.userData.amb); rig.shadowsDirty(); if (window._s !== s) { rig.probe(r, []); rig.probe(r, []); window._s = s }
  pool.reflect(r, scene, cam, []); r.info.reset(); post.render(scene, cam, 2.2); r.getContext().finish(); return JSON.stringify(r.info.render)
}
window.ready = true
