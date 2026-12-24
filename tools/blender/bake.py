"""Work out the station's light and pack everything for the game.
  bake.py <build dir> <game data dir> [samples]
Each group of lamps is baked on its own, bounces and all, into the vertices; the game mixes the
groups, so any lamp can flicker, fail or come back and the whole room answers."""
import sys, os, math, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
B, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); SPP = int(sys.argv[3])
os.makedirs(OUT, exist_ok=True)
ALBEDO = dict(wall=(.16, .20, .18), crown=(.13, .16, .15), green=(.10, .15, .135), dark=(.06, .066, .07), floor=(.10, .10, .095), pool=(.30, .21, .07), steel=(.28, .27, .26), grate=(.15, .145, .14), brass=(.45, .31, .13),
    copper=(.40, .20, .12), red=(.35, .04, .03), rust=(.15, .075, .045), rubber=(.03, .03, .03), slate=(.06, .06, .065), black=(.03, .03, .03), porcelain=(.6, .57, .5), leather=(.10, .05, .03), fabric=(.12, .13, .10), linen=(.4, .37, .32), wood=(.17, .10, .05), bronze=(.28, .19, .10))
# which group each marker lights: name prefix -> (group, kind, power, radius)
G_MAINS, G_FLOOD, G_DESK, G_SEA, G_POOL, G_CABIN, G_ALARM, G_SCOPE = range(8)
SENS = 9.0       # irradiance that maps to full scale; stored as a square root

bpy.ops.wm.open_mainfile(filepath=B + "/station.blend")
sc = bpy.context.scene
objs = [o for o in sc.objects if o.type == 'MESH']; marks = {o.name[3:]: o.matrix_world.copy() for o in sc.objects if o.name.startswith("mk_")}
for n, c in ALBEDO.items():
    m = bpy.data.materials.get(n)
    if m:
        m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); d = nt.nodes.new("ShaderNodeBsdfDiffuse"); o = nt.nodes.new("ShaderNodeOutputMaterial"); d.inputs[0].default_value = (*c, 1); nt.links.new(d.outputs[0], o.inputs[0])

# one mesh, split fine where light changes fast
FINE = dict(floor=.075, wall=.10, crown=.20, wood=.06, green=.09, pool=.07)
bm = bmesh.new(); names = []
mats = sorted({m.name for o in objs for m in o.data.materials}); mid = {n: i for i, n in enumerate(mats)}
big = bpy.data.meshes.new("all")
bpy.ops.object.select_all(action='DESELECT')
dg = bpy.context.evaluated_depsgraph_get(); parts = []
for o in objs:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    t = bpy.data.objects.new("b_" + o.name, me); sc.collection.objects.link(t); parts.append(t)
for o in objs: bpy.data.objects.remove(o)
for t in parts: t.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); ob = parts[0]; me = ob.data
bm = bmesh.new(); bm.from_mesh(me)
lim = [FINE.get(m.name, .16) for m in me.materials]
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
for it in range(7):
    es = [e for e in bm.edges if e.link_faces and e.calc_length() > min(lim[f.material_index] for f in e.link_faces) * 1.42]
    print("split", it, len(es), flush=True)
    if not es: break
    bmesh.ops.subdivide_edges(bm, edges=es, cuts=1, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
print("tris", len(me.polygons), flush=True)

# little cubes that measure the light in the air, for everything that moves
PR = []
for z in (.35, 1.3, 2.3):
    for r, n in ((0, 1), (2.35, 8), (3.9, 14)):
        for i in range(n): a = math.tau * (i + .5 * (r > 3)) / n; PR.append((r * math.cos(a), r * math.sin(a), z))
PR += [(0, 0, -1.2), (0, 0, 3.6), (0, -5.9, 1.2), (0, -7.4, 1.2), (0, -9.2, 1.2), (.9, -10.4, 1.2), (-.6, -10.4, 1.2), (0, -11.6, 1.2), (1.1, -11.2, 1.0), (-1.1, -9.6, .8)]
pm = bpy.data.meshes.new("probes"); vs, fs = [], []
for p in PR:
    for ax in range(3):
        for s in (1, -1):
            n = Vector((0, 0, 0)); n[ax] = s; u = Vector((0, 0, 0)); u[(ax + 1) % 3] = .02; v = n.cross(u); c = Vector(p) + n * .02; b = len(vs)
            vs += [c - u - v, c + u - v, c + u + v, c - u + v]; fs.append((b, b + 1, b + 2, b + 3))
pm.from_pydata(vs, [], fs); po = bpy.data.objects.new("probes", pm); sc.collection.objects.link(po); pm.materials.append(bpy.data.materials["steel"])
for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission"): setattr(po, k, False)

sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = False; cy.max_bounces = 7; cy.diffuse_bounces = 6; cy.sample_clamp_indirect = 4; cy.use_adaptive_sampling = False; cy.light_sampling_threshold = 0; cy.caustics_reflective = False
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 0
lights = []
def lamp(kind, loc, power, size=.05, rot=None, spot=None, blend=.6):
    l = bpy.data.lights.new("l", kind); l.energy = power
    if kind == 'AREA': l.shape = 'DISK'; l.size = size
    elif kind == 'SPOT': l.shadow_soft_size = size; l.spot_size = math.radians(spot); l.spot_blend = blend
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new("l", l); o.location = loc
    if rot is not None: o.rotation_euler = rot
    sc.collection.objects.link(o); lights.append(o); return o
def clear():
    for o in lights: bpy.data.objects.remove(o)
    lights.clear()
P = lambda n: marks[n].translation
def g_mains():
    for i in range(6): lamp('POINT', P("bulb_%d" % i), 30, .04)
def g_flood():
    for i in range(2): lamp('SPOT', P("flood_%d" % i), 420, .09, spot=118)
def g_desk():
    lamp('SPOT', P("desk_lamp"), 26, .05, rot=(math.radians(28), 0, 0), spot=110)
    q = Vector((0, 0, -1)).rotation_difference(P("chart") - P("chart_lamp")); lamp('SPOT', P("chart_lamp") + Vector((0, 0, -.03)), 26, .05, rot=q.to_euler(), spot=110); lamp('POINT', P("bench_lamp"), 5, .05)
def g_sea(): lamp('AREA', P("window") + Vector((0, .5, 0)), 260, 2.5, rot=(math.radians(-90), 0, 0))
def g_pool(): lamp('AREA', (0, 0, -2.2), 160, 3.0, rot=(math.radians(180), 0, 0))
def g_cabin(): lamp('POINT', P("cabin_lamp") - Vector((0, 0, .06)), 60, .05); lamp('POINT', P("corridor_lamp") - Vector((0, 0, .06)), 30, .04)
def g_alarm(): lamp('POINT', P("alarm") + Vector((0, .05, 0)), 60, .06)
def g_scope():
    m = marks["scope"]; lamp('AREA', m.translation + m.to_3x3() @ Vector((0, 0, .06)), 9, .55, rot=(m.to_3x3() @ Matrix.Rotation(math.pi, 3, 'X')).to_euler())
GROUPS = [g_mains, g_flood, g_desk, g_sea, g_pool, g_cabin, g_alarm, g_scope]; INDIRECT_ONLY = {1, 2}      # the game casts these lamps' own beams, with sharp shadows

n_l = len(me.loops); n_p = len(pm.loops); LM = np.zeros((n_l, 8), np.float32); PB = np.zeros((n_p, 8), np.float32)
for t in (me, pm): a = t.color_attributes.new("LM", 'FLOAT_COLOR', 'CORNER'); t.color_attributes.active_color = a; t.color_attributes.render_color_index = list(t.color_attributes).index(a) if a.name in [x.name for x in t.color_attributes] else 0
reuse = "--reuse" in sys.argv
if reuse: z = np.load(B + "/light.npz"); LM, PB = z["LM"], z["PB"]
for gi, fn in enumerate(GROUPS):
    if reuse: break
    clear(); fn(); t0 = time.time()
    for o, store, only in ((ob, LM, gi in INDIRECT_ONLY), (po, PB, False)):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.color_attributes.active_color = o.data.color_attributes["LM"]; cy.samples = SPP if o is ob else 1024
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'} if only else {'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS', margin=0, use_clear=True)
        buf = np.zeros(len(o.data.loops) * 4, np.float32); o.data.color_attributes["LM"].data.foreach_get("color", buf); store[:, gi] = buf.reshape(-1, 4)[:, :3].mean(1)
    print("light", fn.__name__, "%.0fs" % (time.time() - t0), "mean %.3f max %.2f" % (LM[:, gi].mean(), LM[:, gi].max()), flush=True)
np.savez(B + "/light.npz", LM=LM, PB=PB)

def corners(me):
    n = len(me.loops); co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    vi = np.zeros(n, np.int32); me.loops.foreach_get("vertex_index", vi); no = np.zeros(n * 3, np.float32); me.corner_normals.foreach_get("vector", no)
    c = np.zeros(n * 4, np.float32); me.color_attributes["Col"].data.foreach_get("color", c); mt = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get("material_index", mt)
    return co[vi], no.reshape(-1, 3), c.reshape(-1, 4), mt
def swap(v): return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)       # Blender's axes to the game's
blob = bytearray(); index = []
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def emit(name, me, lm=None, origin=None, single=False):
    co, no, col, mt = corners(me); q = np.round(co * 20000).astype(np.int64); nq = np.round(no * 12).astype(np.int64)
    key = np.concatenate([q, nq, np.round(col[:, 2:3] * 255).astype(np.int64), np.repeat(mt, 3)[:, None]], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv)
    avg = lambda v: np.stack([np.bincount(inv, v[:, i]) / cnt for i in range(v.shape[1])], 1)
    pos = swap(co[first]); nor = swap(avg(no)); nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6); c8 = np.clip(np.round(avg(col) * 255), 0, 255).astype(np.uint8)
    L = None if lm is None else np.clip(np.round(np.sqrt(np.clip(avg(lm) / SENS, 0, 1)) * 65535), 0, 65535).astype(np.uint16)
    tri = inv.reshape(-1, 3)
    cen = pos[tri].mean(1); sec = np.where(cen[:, 2] > 5.0, np.where(cen[:, 2] > 8.72, 9, 8), (np.floor((np.arctan2(cen[:, 2], cen[:, 0]) + math.pi) / math.tau * 8).astype(int)) % 8) if lm is not None else np.zeros(len(tri), int)
    for m in range(len(me.materials)):
      for sct in range(10 if lm is not None else 1):         # cut by place, so what's behind you costs nothing
        t = tri[(mt == m) & (sec == sct)]
        if not len(t): continue
        used, r = np.unique(t, return_inverse=True); r = r.reshape(-1)
        e = dict(name=name, mat=me.materials[m].name, n=int(len(used)), i=int(len(r)), pos=put(pos[used].astype(np.float32)), nor=put(np.round(np.concatenate([nor[used], np.zeros((len(used), 1))], 1) * 32767).astype(np.int16)), col=put(c8[used]), idx=put(r.astype(np.uint32)))
        if L is not None: e["lm"] = put(L[used])
        index.append(e)
emit("station", me, LM)
print("station verts", sum(e["n"] for e in index), "bytes", len(blob), flush=True)
gm = {}
S = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
for n, m in marks.items(): g = S @ m @ S.inverted(); gm[n] = [round(g[r][c], 5) for c in range(4) for r in range(4)]
bpy.ops.wm.open_mainfile(filepath=B + "/parts.blend"); dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); b2 = bmesh.new(); b2.from_mesh(m2); bmesh.ops.triangulate(b2, faces=b2.faces[:]); b2.to_mesh(m2); b2.free(); emit(o.name, m2)
pb = PB.reshape(len(PR), 6, 4, 8).mean(2)[:, [0, 1, 4, 5, 3, 2]]      # to the game's +x -x +y -y +z -z
json.dump(dict(sens=SENS, parts=index, marks=gm, probes=[dict(p=[round(p[0], 3), round(p[2], 3), round(-p[1], 3)], l=[[round(float(x), 4) for x in f] for f in pb[i]]) for i, p in enumerate(PR)]), open(OUT + "/world.json", "w"), separators=(",", ":"))
open(OUT + "/world.bin", "wb").write(blob); print("total bytes", len(blob), "verts", sum(e["n"] for e in index), "tris", sum(e["i"] for e in index) // 3)
