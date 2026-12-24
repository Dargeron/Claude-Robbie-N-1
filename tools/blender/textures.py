"""Tiling surface textures, made in Blender (Cycles, procedural nodes on a 4D torus so they
repeat without a seam) and finished with numpy. Usage: python3 textures.py <out_dir> [size]
  surface.png  R clouds  G chips  B grain  A scratches    (what the metal shader mixes)
  *_n.png      detail normal maps: paint, cast, brushed, leather, weave, wood
"""
import sys, os, math
import numpy as np
import bpy
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit

OUT = os.path.abspath(sys.argv[1]); SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
os.makedirs(OUT, exist_ok=True)


def render(build):
    """Render build(nodes, links, coord, w) -> a value socket, as a float array."""
    kit.reset()
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=1); pl = bpy.context.object
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1; cam.location = (0, 0, 1); sc.camera = cam
    m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    N.clear(); pl.data.materials.append(m)
    tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["UV"], sp.inputs[0])

    def math_(op, a, b=None):
        n = N.new("ShaderNodeMath"); n.operation = op
        for i, x in enumerate((a, b)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]

    def torus(scale_u=1.0, scale_v=1.0):
        au, av = math_('MULTIPLY', sp.outputs[0], math.tau), math_('MULTIPLY', sp.outputs[1], math.tau)
        c = N.new("ShaderNodeCombineXYZ")
        for i, (f, a, s) in enumerate((("COSINE", au, scale_u), ("SINE", au, scale_u), ("COSINE", av, scale_v))):
            L.new(math_('MULTIPLY', math_(f, a), s / math.tau), c.inputs[i])
        return c.outputs[0], math_('MULTIPLY', math_("SINE", av), scale_v / math.tau)

    out = build(N, L, torus, math_)
    e = N.new("ShaderNodeEmission"); L.new(out, e.inputs[0])
    o = N.new("ShaderNodeOutputMaterial"); L.new(e.outputs[0], o.inputs[0])
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = 0.01
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.view_settings.view_transform = 'Raw'
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'
    p = os.path.join(OUT, "_t.exr"); sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p); a = np.array(im.pixels[:], dtype=np.float32).reshape(SIZE, SIZE, -1)[::-1, :, 0]
    os.remove(p)
    return a


def noise(scale, detail=8.0, rough=0.55, su=1.0, sv=1.0, distort=0.0):
    def b(N, L, torus, M):
        v, w = torus(su, sv); n = N.new("ShaderNodeTexNoise"); n.noise_dimensions = '4D'
        L.new(v, n.inputs["Vector"]); L.new(w, n.inputs["W"])
        n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough; n.inputs["Distortion"].default_value = distort
        return n.outputs[0]
    return render(b)


def voronoi(scale, feature='F1', su=1.0, sv=1.0):
    def b(N, L, torus, M):
        v, w = torus(su, sv); n = N.new("ShaderNodeTexVoronoi"); n.voronoi_dimensions = '4D'; n.feature = feature
        L.new(v, n.inputs["Vector"]); L.new(w, n.inputs["W"]); n.inputs["Scale"].default_value = scale
        return n.outputs["Distance"]
    return render(b)


def norm(a, lo=1, hi=99):
    p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p + 1e-9), 0, 1)


def blur(a, r):
    k = np.exp(-(np.fft.fftfreq(SIZE) * SIZE) ** 2 / (2 * r * r)); k /= k.sum()
    K = np.fft.fft(k); return np.real(np.fft.ifft2(np.fft.fft2(a) * np.outer(K, K)))


def normal(h, strength, name):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * SIZE / 1024
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * SIZE / 1024
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(os.path.join(OUT, name + "_n.png"), optimize=True)


def scratches(count, seed, lo=.05, hi=.5, spread=math.pi):
    r = np.random.default_rng(seed); a = np.zeros((SIZE, SIZE), np.float32)
    for _ in range(count):
        L_ = r.uniform(lo, hi) * SIZE; t = r.uniform(-spread / 2, spread / 2); n = int(L_ * 1.5)
        s = np.linspace(0, 1, n); bow = r.normal(0, .03) * L_
        x = r.uniform(0, SIZE) + np.cos(t) * s * L_ - np.sin(t) * bow * np.sin(np.pi * s)
        y = r.uniform(0, SIZE) + np.sin(t) * s * L_ + np.cos(t) * bow * np.sin(np.pi * s)
        a[y.astype(int) % SIZE, x.astype(int) % SIZE] = np.maximum(a[y.astype(int) % SIZE, x.astype(int) % SIZE], r.uniform(.25, 1) * np.sin(np.pi * s) ** .5)
    return a


clouds = norm(noise(1.6, 10, .6, 2, 2))
clouds2 = norm(noise(3.0, 6, .5, 2, 2, .8))
grain = norm(noise(30, 5, .7, 2, 2))
vor = norm(voronoi(7, 'F1', 3, 3))
patch = norm(noise(5.5, 12, .72, 2.2, 2.2))
chips = norm(patch * .72 + (1 - vor) * .28)
scr = np.clip(blur(scratches(520, 3), .55) * 2.2, 0, 1)
surf = np.dstack([clouds * .7 + clouds2 * .3, chips, grain, scr])
Image.fromarray((np.clip(surf, 0, 1) * 255).astype(np.uint8), "RGBA").save(os.path.join(OUT, "surface.png"), optimize=True)

peel = norm(noise(16, 3, .5, 2, 2)); dents = norm(noise(2.4, 3, .45, 2, 2))
normal(blur(peel, 1.4) * .5 + dents * 1.6 - scr * .12, 3.2, "paint")
cast = norm(noise(22, 8, .75, 2, 2)); pits = np.clip(1 - norm(voronoi(26, 'F1', 2, 2)) * 3, 0, 1)
normal(cast * .9 - pits * .5 + dents * 1.2, 4.0, "cast")
br = blur(np.random.default_rng(5).random((SIZE, SIZE)).astype(np.float32), .6)
k = np.exp(-(np.fft.fftfreq(SIZE) * SIZE) ** 2 / (2 * 60.0 ** 2)); k /= k.sum()
br = norm(np.real(np.fft.ifft(np.fft.fft(br, axis=1) * np.fft.fft(k), axis=1)))
normal(br * .5 + dents * .8 - scr * .3, 2.6, "brushed")
le = norm(voronoi(17, 'DISTANCE_TO_EDGE', 2.4, 2.4)); wr = norm(noise(5, 6, .6, 2, 2))
normal(np.sqrt(le) * .9 + wr * 1.2, 4.5, "leather")
y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE; f = 48
warp = np.abs(np.sin(np.pi * x * f)); weft = np.abs(np.sin(np.pi * y * f)); chk = ((np.floor(x * f) + np.floor(y * f)) % 2)
weave = np.where(chk > 0, warp ** .6 * (.55 + .45 * weft), weft ** .6 * (.55 + .45 * warp))
normal(blur(weave + grain * .35, .8) + wr * 1.1, 4.2, "weave")
wood = norm(noise(6, 10, .65, .5, 9, 1.2)); wd2 = norm(noise(16, 4, .6, .7, 26))
normal(wood * 1.0 + wd2 * .5, 3.2, "wood")
Image.fromarray((np.clip(wood * .65 + wd2 * .35, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, "wood.png"), optimize=True)
prev = [np.asarray(Image.fromarray((c * 255).clip(0, 255).astype(np.uint8)).resize((384, 384))) for c in (surf[..., 0], surf[..., 1], surf[..., 2], surf[..., 3], wood)]
Image.fromarray(np.hstack(prev)).save("/tmp/claude-0/s/005025783597/scratchpad/tex_preview.png")

# Tread plate: raised lozenges, alternating, worn flat on top
def tread():
    c = 8; u, v = x * c, y * c
    h = np.zeros_like(x)
    for ox, oy, s in ((.25, .25, 1), (.75, .75, 1), (.75, .25, -1), (.25, .75, -1)):
        du, dv = (u - ox + .5) % 1 - .5, (v - oy + .5) % 1 - .5
        a, b = (du + s * dv) / 1.414, (dv - s * du) / 1.414
        d = np.abs(a) / .24 + np.abs(b) / .062
        h = np.maximum(h, np.clip((1 - d) * 3, 0, 1))
    return h
tr = tread()
normal(blur(tr, 1.6) * 3.2 + grain * .25 + dents * .8 - scr * .3, 3.4, "tread")
Image.fromarray((blur(tr, 1.0).clip(0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, "tread.png"), optimize=True)
