"""Modelling kit for the station (Blender as a Python module: pip install bpy).

Everything is built from a few primitives that know where their edges are. Each corner of
the mesh carries a colour the game's shader reads (game/world3d/metal.gdshader):
  R  wear: 1 on bevelled edges, fading to 0 across an inset, so paint chips where hands and boots go
  G  openness: ray-cast ambient occlusion (0 in crevices, 1 in the open), for grime and rust
  B  a random value per part, so no two plates are quite the same tint
Units are metres, Z up; the glTF exporter turns that into Godot's Y up (north, Blender +Y, is Godot -Z).
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, Quaternion
from mathutils.bvhtree import BVHTree

rng = random.Random(9)
TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    return m


class Group:
    """Parts collected into one mesh with one origin (its pivot in the game)."""

    def __init__(self, name, origin=(0, 0, 0)):
        self.name, self.origin = name, Vector(origin)
        self.bm = bmesh.new()
        self.wear = self.bm.loops.layers.float.new("wear")
        self.part = self.bm.loops.layers.float.new("part")
        self.mats = []
        self.xf = Matrix.Identity(4)      # current transform, for sub-assemblies

    # -- plumbing
    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def absorb(self, bm, mat, m=None, smooth=True):
        """Take a finished little bmesh (with its own 'wear' layer) into the group."""
        lw = bm.loops.layers.float.get("wear")
        idx = self.slot(mat)
        tint = rng.random()
        full = self.xf @ (m or Matrix.Identity(4))
        flip = full.determinant() < 0
        vmap = {v: self.bm.verts.new(full @ v.co) for v in bm.verts}
        for f in bm.faces:
            vs = [vmap[l.vert] for l in f.loops]
            ws = [l[lw] if lw else 0.0 for l in f.loops]
            if flip:
                vs.reverse(); ws.reverse()
            try:
                nf = self.bm.faces.new(vs)
            except ValueError:
                continue
            nf.material_index = idx
            nf.smooth = smooth
            for l, w in zip(nf.loops, ws):
                l[self.wear] = w
                l[self.part] = tint
        bm.free()

    # -- primitives
    def box(self, size, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", bevel=0.006, inset=0.02, cut=0.5, seg=2):
        bm = bmesh.new()
        lw = bm.loops.layers.float.new("wear")
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        small = min(size)
        bevel = min(bevel, small * 0.3)
        if bevel > 0:
            big = set()
            r = bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, profile=0.6, affect='EDGES')
            edgef = set(r["faces"])
            for f in bm.faces:
                for l in f.loops:
                    l[lw] = 1.0 if f in edgef else 0.0
            flats = [f for f in bm.faces if f not in edgef]
            if inset > 0 and small > 0:
                ins = [f for f in flats if min(e.calc_length() for e in f.edges) > inset * 3]
                if ins:
                    for f in ins:
                        for l in f.loops:
                            l[lw] = 0.75
                    r = bmesh.ops.inset_individual(bm, faces=ins, thickness=inset, use_even_offset=True)
                    for f in ins:
                        for l in f.loops:
                            l[lw] = 0.0
                    for f in r["faces"]:
                        inner = {v for g in ins for v in g.verts}
                        for l in f.loops:
                            l[lw] = 0.0 if l.vert in inner else 0.75
        _cut_long(bm, cut)
        self.absorb(bm, mat, _m(loc, rot))

    def lathe(self, profile, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", seg=32, chamfer=0.004, arc=TAU, closed=False):
        """Revolve (radius, z) points round Z. Corners get a chamfer that counts as an edge."""
        pts = _chamfer(profile, chamfer, closed)
        bm = bmesh.new()
        lw = bm.loops.layers.float.new("wear")
        full = abs(arc - TAU) < 1e-6
        n = seg if full else seg + 1
        rings = []
        for (r, z, w) in pts:
            if r < 1e-5:
                v = bm.verts.new((0, 0, z)); rings.append([v] * n)
            else:
                rings.append([bm.verts.new((r * math.cos(arc * i / seg), r * math.sin(arc * i / seg), z)) for i in range(n)])
        count = len(pts) if closed else len(pts) - 1
        for k in range(count):
            a, b = rings[k], rings[(k + 1) % len(pts)]
            wa, wb = pts[k][2], pts[(k + 1) % len(pts)][2]
            for i in range(seg):
                j = (i + 1) % n if full else i + 1
                vs, ws = [], []
                for v, w in ((a[i], wa), (a[j], wa), (b[j], wb), (b[i], wb)):
                    if v not in vs:
                        vs.append(v); ws.append(w)
                if len(vs) < 3:
                    continue
                try:
                    f = bm.faces.new(vs)
                except ValueError:
                    continue
                for l in f.loops:
                    l[lw] = ws[vs.index(l.vert)]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.absorb(bm, mat, _m(loc, rot))

    def cyl(self, r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", seg=24, bevel=0.004):
        self.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], loc, rot, mat, seg, min(bevel, r * .3, h * .3))

    def ring(self, ro, ri, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", seg=48, bevel=0.005, arc=TAU):
        self.lathe([(ri, -h / 2), (ro, -h / 2), (ro, h / 2), (ri, h / 2)], loc, rot, mat, seg, min(bevel, h * .3, (ro - ri) * .3), arc, closed=True)

    def torus(self, R, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", seg=48, sides=12, arc=TAU, wear=0.25):
        prof = [(R + r * math.cos(TAU * i / sides), r * math.sin(TAU * i / sides)) for i in range(sides)]
        bm_prof = [(a, b, wear) for a, b in prof]
        self._raw_lathe(bm_prof, loc, rot, mat, seg, arc)

    def _raw_lathe(self, pts, loc, rot, mat, seg, arc):
        bm = bmesh.new(); lw = bm.loops.layers.float.new("wear")
        full = abs(arc - TAU) < 1e-6; n = seg if full else seg + 1
        rings = [[bm.verts.new((r * math.cos(arc * i / seg), r * math.sin(arc * i / seg), z)) for i in range(n)] for r, z, w in pts]
        for k in range(len(pts)):
            a, b = rings[k], rings[(k + 1) % len(pts)]
            for i in range(seg):
                j = (i + 1) % n if full else i + 1
                f = bm.faces.new((a[i], a[j], b[j], b[i]))
                for l in f.loops:
                    l[lw] = pts[k][2]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.absorb(bm, mat, _m(loc, rot))

    def sphere(self, r, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat="steel", seg=24, wear=0.1):
        bm = bmesh.new(); lw = bm.loops.layers.float.new("wear")
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r)
        for f in bm.faces:
            for l in f.loops: l[lw] = wear
        self.absorb(bm, mat, _m(loc, rot) @ Matrix.Diagonal((*scale, 1)))

    def tube(self, pts, r, mat="steel", sides=12, bend=0.0, wear=0.12, steps=6, caps=True):
        """A pipe through points; bend > 0 rounds the corners with that radius."""
        pts = [Vector(p) for p in pts]
        path = _round(pts, bend, steps) if bend > 0 else pts
        bm = bmesh.new(); lw = bm.loops.layers.float.new("wear")
        t0 = (path[1] - path[0]).normalized()
        up = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
        n = t0.cross(up).normalized()
        rings = []
        for i, p in enumerate(path):
            t = ((path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)])).normalized()
            n = (n - t * n.dot(t)).normalized()
            b = t.cross(n)
            k = 1.0
            if 0 < i < len(path) - 1:      # keep the pipe's width round a corner
                c = (path[i] - path[i - 1]).normalized().dot(t)
                k = 1.0 / max(c, 0.6)
            rings.append([bm.verts.new(p + (n * math.cos(TAU * j / sides) + b * math.sin(TAU * j / sides)) * r * (k if bend == 0 else 1)) for j in range(sides)])
        for a, b_ in zip(rings, rings[1:]):
            for j in range(sides):
                bm.faces.new((a[j], a[(j + 1) % sides], b_[(j + 1) % sides], b_[j]))
        if caps:
            bm.faces.new(rings[0]); bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            for l in f.loops: l[lw] = wear
        self.absorb(bm, mat)

    def sweep(self, section, path, mat="steel", normal_hint=None, wear_edges=True, closed_path=False):
        """Sweep a 2D section [(across, out)] along a path; for ribs, rails and frames."""
        path = [Vector(p) for p in path]
        bm = bmesh.new(); lw = bm.loops.layers.float.new("wear")
        rings = []
        N = len(path)
        for i, p in enumerate(path):
            a = path[(i - 1) % N] if closed_path else path[max(i - 1, 0)]
            b = path[(i + 1) % N] if closed_path else path[min(i + 1, N - 1)]
            t = (b - a).normalized()
            out = normal_hint(p) if callable(normal_hint) else Vector(normal_hint)
            out = (out - t * out.dot(t)).normalized()
            s = t.cross(out)
            rings.append([bm.verts.new(p + s * x + out * y) for x, y in section])
        m = len(section)
        rng_ = range(N) if closed_path else range(N - 1)
        for i in rng_:
            a, b = rings[i], rings[(i + 1) % N]
            for j in range(m):
                bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
        if not closed_path:
            bm.faces.new(rings[0]); bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            for l in f.loops: l[lw] = 0.0
        if wear_edges:
            sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
            r = bmesh.ops.bevel(bm, geom=sharp, offset=0.005, segments=1, affect='EDGES', clamp_overlap=True)
            for f in r["faces"]:
                for l in f.loops: l[lw] = 1.0
        self.absorb(bm, mat)

    def grid(self, fn, nu, nv, mat="steel", wear=0.0, flip=False, toward=None):
        """A surface from fn(u, v) with u, v in 0..1."""
        bm = bmesh.new(); lw = bm.loops.layers.float.new("wear")
        vs = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                q = [vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]]
                if toward is not None:       # face the room, whichever way round the function runs
                    a, b, c = q[0].co, q[1].co, q[2].co; n = (b - a).cross(c - a)
                    if n.length < 1e-9: n = (c - a).cross(q[3].co - a)
                    flip = n.dot(Vector(toward) - a) < 0
                f = bm.faces.new(q[::-1] if flip else q)
                for l in f.loops: l[lw] = wear
        self.absorb(bm, mat)

    def rivet(self, loc, n, r=0.012, mat="steel"):
        self.lathe([(0, r * .75), (r * .55, r * .62), (r * .92, r * .25), (r, 0)], loc, _look(n), mat, 8, 0)

    def bolt(self, loc, n, r=0.02, mat="steel", washer=True):
        rot = _look(n)
        if washer:
            self.cyl(r * 1.55, r * .3, Vector(loc) + Vector(n).normalized() * r * .15, rot, mat, 16, r * .08)
        self.lathe([(0, r * 1.1), (r * .8, r * 1.1), (r, r * .95), (r, 0)], Vector(loc) + Vector(n).normalized() * r * .3, rot, mat, 6, 0)

    def bolt_ring(self, R, count, loc=(0, 0, 0), axis=(0, 0, 1), r=0.02, mat="steel", rivet=False, start=0.0, arc=TAU):
        q = Vector((0, 0, 1)).rotation_difference(Vector(axis).normalized())
        for i in range(count):
            a = start + arc * i / count
            p = Vector(loc) + q @ Vector((R * math.cos(a), R * math.sin(a), 0))
            (self.rivet if rivet else self.bolt)(p, axis, r, mat)

    def wheel(self, R, loc=(0, 0, 0), rot=(0, 0, 0), mat="red", hub="brass", spokes=5, r=0.014, lobes=0):
        """A hand wheel in the XY plane (axis Z)."""
        old = self.xf; self.xf = old @ _m(loc, rot)
        self.torus(R, r, mat=mat, seg=48, sides=12, wear=0.55)
        for i in range(spokes):
            a = TAU * i / spokes
            self.tube([(0, 0, -r * .6), (R * .5 * math.cos(a), R * .5 * math.sin(a), -r * .3), (R * math.cos(a), R * math.sin(a), 0)], r * .62, mat, 8, wear=.3)
            if lobes:
                self.sphere(r * 1.5, (R * math.cos(a), R * math.sin(a), 0), mat=mat, seg=12, wear=.7)
        self.lathe([(0, r * 1.6), (R * .1, r * 1.6), (R * .17, r * .6), (R * .17, -r * 1.6), (0, -r * 1.6)], mat=mat, seg=24)
        self.bolt((0, 0, r * 1.6), (0, 0, 1), R * .055, hub)
        self.xf = old

    def flange(self, p, axis, r, mat="steel", bolts=8, t=0.02):
        """Two bolted pipe flanges."""
        rot = _look(axis); a = Vector(axis).normalized()
        for s in (-1, 1):
            self.cyl(r * 1.75, t, Vector(p) + a * s * t * .56, rot, mat, 28, .003)
        self.bolt_ring(r * 1.42, bolts, Vector(p) + a * t * 1.06, axis, r * .16, "steel")
        self.bolt_ring(r * 1.42, bolts, Vector(p) - a * t * 1.06, -a, r * .16, "steel")

    # -- finishing
    def finish(self, sharp=52, parent=None):
        bm = self.bm
        bmesh.ops.transform(bm, matrix=Matrix.Translation(-self.origin), verts=bm.verts)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(sharp):
                e.smooth = False
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me); bm.free()
        for m in self.mats:
            me.materials.append(material(m))
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = self.origin
        mod = ob.modifiers.new("wn", "WEIGHTED_NORMAL"); mod.keep_sharp = True; mod.weight = 80
        if parent:
            ob.parent = parent
        return ob


def _m(loc, rot):
    if isinstance(rot, Matrix):
        return Matrix.Translation(loc) @ rot.to_4x4()
    if isinstance(rot, Quaternion):
        return Matrix.Translation(loc) @ rot.to_matrix().to_4x4()
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()


def _look(n):
    return Vector((0, 0, 1)).rotation_difference(Vector(n).normalized())


def _chamfer(profile, c, closed):
    n = len(profile); out = []
    P = [Vector((r, z)) for r, z in profile]
    for i, p in enumerate(P):
        if c <= 0 or (not closed and i in (0, n - 1)) or p.x < 1e-5:
            out.append((p.x, p.y, 0.0)); continue
        a, b = P[(i - 1) % n] - p, P[(i + 1) % n] - p
        if a.length < 1e-6 or b.length < 1e-6 or a.angle(b) > math.radians(152):
            out.append((p.x, p.y, 0.0)); continue
        k = min(c, a.length * .45, b.length * .45); w = min(c * 4, a.length * .45); w2 = min(c * 4, b.length * .45)
        A, B = a.normalized(), b.normalized()
        if w > k * 1.5: q = p + A * w; out.append((q.x, q.y, 0.0))
        q = p + A * k; out.append((q.x, q.y, 1.0))
        q = p + B * k; out.append((q.x, q.y, 1.0))
        if w2 > k * 1.5: q = p + B * w2; out.append((q.x, q.y, 0.0))
    return out


def _round(pts, bend, steps):
    out = [pts[0]]
    for a, p, b in zip(pts, pts[1:], pts[2:]):
        u, v = (a - p), (b - p)
        k = min(bend, u.length * .49, v.length * .49)
        s, e = p + u.normalized() * k, p + v.normalized() * k
        for i in range(steps + 1):
            t = i / steps
            out.append(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t)
    out.append(pts[-1])
    return out


def _cut_long(bm, limit):
    """Subdivide long edges so the ray-cast grime has somewhere to live."""
    for _ in range(5):
        long_ = [e for e in bm.edges if e.calc_length() > limit]
        if not long_:
            break
        bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1, use_grid_fill=True)
    ng = [f for f in bm.faces if len(f.verts) > 4]
    if ng:
        bmesh.ops.triangulate(bm, faces=ng)


def bake_colors(objects, rays=20, reach=0.7, occluders=None):
    """Bake wear, ray-cast openness and the per-part tint into the corner colours."""
    dirs = []
    for i in range(rays):      # a cosine-weighted hemisphere
        u = (i + .5) / rays; a = i * 2.399963
        r = math.sqrt(u); dirs.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u))))
    dg = bpy.context.evaluated_depsgraph_get()
    vs, fs = [], []
    for ob in (occluders or objects):
        me = ob.data; base = len(vs); mw = ob.matrix_world
        vs += [mw @ v.co for v in me.vertices]
        fs += [[base + i for i in p.vertices] for p in me.polygons]
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0.0)
    for ob in objects:
        me = ob.data; mw = ob.matrix_world; mr = mw.to_3x3()
        wear = me.attributes["wear"].data; part = me.attributes["part"].data
        col = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER')
        cache = {}
        for p in me.polygons:
            n = (mr @ p.normal).normalized()
            q = Vector((0, 0, 1)).rotation_difference(n)
            nk = (round(n.x, 1), round(n.y, 1), round(n.z, 1))
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index
                key = (vi, nk)
                ao = cache.get(key)
                if ao is None:
                    o = mw @ me.vertices[vi].co
                    c = mw @ p.center
                    o = o + (c - o) * 0.02 + n * 0.004
                    hit = 0.0
                    for d in dirs:
                        h = tree.ray_cast(o, q @ d, reach)
                        if h[0] is not None:
                            hit += 1.0 - (h[3] / reach) ** .5 * .8
                    ao = 1.0 - hit / rays
                    cache[key] = ao
                col.data[li].color = (wear[li].value, ao, part[li].value, 1.0)
        me.color_attributes.active_color = col
        me.attributes.remove(me.attributes["wear"]); me.attributes.remove(me.attributes["part"])


def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
        export_materials='EXPORT', export_texcoords=True, export_normals=True, export_animations=False)
