"""The station: a drowned pressure hall. python3 station.py <out.glb>
North (+Y here, -Z in the game) is the window. Angles are degrees anticlockwise from east."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Matrix
import kit
from kit import Group, TAU, rng

kit.reset()
R, HS, TOP, RT = 5.2, 3.2, 5.35, 1.15     # hall radius, wall height, crown height, crown ring radius
rad = math.radians


def pol(r, deg, z=0.0):
    return Vector((r * math.cos(rad(deg)), r * math.sin(rad(deg)), z))


def out(deg):
    return Vector((math.cos(rad(deg)), math.sin(rad(deg)), 0))


def on_wall(deg0, x, z, d=0.0):
    """x metres to the right (seen from inside) of angle deg0 on the wall, d metres into the room."""
    a = rad(deg0) - x / R
    return Vector(((R - d) * math.cos(a), (R - d) * math.sin(a), z))


def dome(deg, t):
    """The crown: t 0 at the top of the wall, 1 at the crown ring."""
    a = t * math.pi / 2
    r = RT + (R - RT) * math.cos(a) ** .9 if t < 1 else RT
    return pol(r, deg, HS + (TOP - HS) * math.sin(a))


FACE = Matrix.Rotation(rad(90), 3, 'X')       # local +Z towards the operator (-Y), +Y up
def marker(name, loc, rot=0.0):
    """rot: a turn about the vertical in degrees, or a whole orientation (things that lie on a sloping face)."""
    e = bpy.data.objects.new("mk_" + name, None)
    q = Matrix.Rotation(rad(rot), 4, 'Z') if isinstance(rot, (int, float)) else (rot.to_matrix() if hasattr(rot, "to_matrix") else rot).to_4x4()
    if isinstance(rot, tuple): q = rot
    e.matrix_world = Matrix.Translation(loc) @ q; e.empty_display_size = .1
    bpy.context.scene.collection.objects.link(e); marks.append(e)


def facing(deg):      # local +X = right seen from inside, +Y = into the wall, +Z up
    return Matrix.Rotation(rad(deg - 90), 4, 'Z')


marks, objs = [], []
def done(g, **k):
    o = g.finish(**k); objs.append(o); return o


# ------------------------------------------------------------------ shell
g = Group("shell")
def patch(deg0, contour, half=1.36, z0=0.0, z1=HS, zc=1.95, mat="wall", n=72):
    """A wall bay with a hole: blend from the hole's outline to the bay's edge."""
    def edge(a):
        c, s = math.cos(a), math.sin(a)
        k = min(half / abs(c) if abs(c) > 1e-6 else 1e9, ((z1 - zc) if s > 0 else (zc - z0)) / abs(s) if abs(s) > 1e-6 else 1e9)
        return c * k, s * k
    def fn(u, v):
        a = u * TAU; hx, hz = contour(a); ex, ez = edge(a)
        t = v
        return on_wall(deg0, hx + (ex - hx) * t, zc + hz + (ez - hz) * t)
    g.grid(fn, n, 6, mat, toward=(0, 0, 1.7))

HOLE_W = 1.32
def door(a):                    # a submarine hatch: superellipse 1.3 x 2.1 standing on the floor
    c, s = math.cos(a), math.sin(a); p = .55
    return .66 * abs(c) ** p * (1 if c > 0 else -1), 1.04 * abs(s) ** p * (1 if s > 0 else -1)

for k in range(12):
    c = 30 * k
    if c == 90:
        patch(90, lambda a: (HOLE_W * math.cos(a), HOLE_W * math.sin(a))); continue
    if c == 270:
        patch(270, door, zc=1.06); continue
    for z0, z1 in ((.0, 1.55), (1.55, HS)):
        d = .012 if z0 else .03
        half = 1.3
        g.grid(lambda u, v: on_wall(c, (u - .5) * 2.74, z0 + (z1 - z0) * v), 10, 6, "wall", toward=(0, 0, 1.7))
        # a doubling plate, riveted round its edge
        zz0, zz1 = z0 + .09, z1 - .07
        g.sweep([(-(zz1 - zz0) / 2, 0), ((zz1 - zz0) / 2, 0), ((zz1 - zz0) / 2, d), (-(zz1 - zz0) / 2, d)],
                [on_wall(c, -1.17 + 2.34 * i / 10, (zz0 + zz1) / 2) for i in range(11)], "wall", normal_hint=lambda p: -Vector((p.x, p.y, 0)))
        for i in range(17):
            x = -1.12 + 2.24 * i / 16
            for z in (zz0 + .045, zz1 - .045):
                p = on_wall(c, x, z, d); g.rivet(p, -Vector((p.x, p.y, 0)), .0125, "wall")
        for i in range(1, 9):
            z = zz0 + .045 + (zz1 - zz0 - .09) * i / 9
            for x in (-1.12, 1.12):
                p = on_wall(c, x, z, d); g.rivet(p, -Vector((p.x, p.y, 0)), .0125, "wall")
    # a stringer between the tiers
    g.sweep([(-.05, 0), (.05, 0), (.05, .02), (.012, .02), (.012, .09), (-.012, .09), (-.012, .02), (-.05, .02)],
            [on_wall(c, -1.32 + 2.64 * i / 10, 1.55) for i in range(11)], "dark", normal_hint=lambda p: -Vector((p.x, p.y, 0)))
# crown plates
for k in range(12):
    c = 30 * k
    g.grid(lambda u, v: dome(c - 15 + 30 * u, v), 8, 14, "crown", toward=(0, 0, 1.7))
    for t in (.3, .62):
        for i in range(12):
            a = c - 13 + 26 * i / 11
            p, q = dome(a, t), dome(a, t + .02)
            n = (Vector((0, 0, 1.9)) - p).normalized()
            g.rivet(p, n, .014, "crown")
done(g)

g = Group("ribs")
I = lambda w, h, t: [(-w, 0), (w, 0), (w, t), (t * .5, t), (t * .5, h - t), (w, h - t), (w, h), (-w, h), (-w, h - t), (-t * .5, h - t), (-t * .5, t), (-w, t)]
for k in range(12):
    a = 15 + 30 * k
    path = [pol(R, a, z) for z in (0, .5, 1.0, 1.5, 2.0, 2.5, 3.0)] + [dome(a, t) for t in [i / 16 for i in range(17)]]
    ctr = Vector((0, 0, 1.7))
    g.sweep(I(.085, .24, .02), path, "dark", normal_hint=lambda p: (-Vector((p.x, p.y, 0)).normalized() if p.z <= HS else (ctr - p).normalized()))
    o_ = out(a); s_ = Vector((-o_.y, o_.x, 0))
    g.box((.30, .30, .05), pol(R - .14, a, .025), Matrix.Rotation(rad(a), 3, 'Z'), "dark", .008)
    for sx in (-.1, .1):
        for sy in (-.1, .1):
            g.bolt(pol(R - .14, a, .05) + o_ * sx + s_ * sy, (0, 0, 1), .014, "steel")
    for z in (.35, .8, 1.25, 1.8, 2.3, 2.8):
        for s in (-1, 1):
            g.rivet(pol(R - .24, a, z) + s_ * .055 * s, -o_, .011, "dark")
    # a gusset where the wall meets the crown
    g.box((.34, .018, .34), pol(R - .32, a, HS + .02), Matrix.Rotation(rad(a), 3, 'Z') @ Matrix.Rotation(rad(45), 3, 'Y'), "dark", .004)
g.ring(RT + .16, RT - .02, .22, (0, 0, TOP - .02), mat="dark", seg=64, bevel=.012)
g.bolt_ring(RT + .08, 24, (0, 0, TOP - .13), (0, 0, -1), .022)
g.lathe([(RT, TOP), (RT, TOP + 1.6), (0, TOP + 1.6)], mat="dark", seg=48)
done(g)

# ------------------------------------------------------------------ window
g = Group("window")
wc = on_wall(90, 0, 1.95); wrot = Matrix.Rotation(rad(90), 3, 'X')      # local Z = into the room (-Y)
g.lathe([(1.13, -.34), (1.40, -.10), (1.47, .02), (1.47, .10), (1.38, .13), (1.16, .13), (1.13, .09)], wc, wrot, "brass", 72, .008, closed=True)
g.ring(1.14, 1.06, .06, wc + Vector((0, .06, 0)), wrot, "rubber", 72)
g.bolt_ring(1.30, 24, wc - Vector((0, .13, 0)), (0, -1, 0), .030, "brass")
for i in range(8):               # dogs that clamp the storm cover
    a = TAU * (i + .5) / 8; p = wc + Vector((1.43 * math.cos(a), -.13, 1.43 * math.sin(a)))
    if p.z < 1.0: continue
    g.box((.07, .10, .15), p, Matrix.Rotation(-a + math.pi / 2, 3, 'Y'), "dark", .012)
    g.cyl(.018, .20, p + Vector((0, -.05, 0)), (rad(90), 0, 0), "steel", 12)
g.box((2.4, .035, .035), wc + Vector((0, .02, 0)), mat="brass", bevel=.006)      # glazing bars
g.box((.035, .035, 2.4), wc + Vector((0, .02, 0)), mat="brass", bevel=.006)
g.cyl(.10, .06, wc + Vector((0, .0, 0)), wrot, "brass", 24)
done(g)
marker("window", wc)

# ------------------------------------------------------------------ floor and moon pool
g = Group("floor")
for k in range(12):
    a0 = 30 * k + .35; a1 = 30 * k + 29.65
    def fn(u, v, a0=a0, a1=a1):
        return pol(2.72 + (R - 2.72) * v, a0 + (a1 - a0) * u, 0)
    g.grid(fn, 8, 8, "floor", toward=(0, 0, 90))
    for r in (2.80, 3.9, 5.0):
        for f in (.06, .35, .65, .94):
            g.lathe([(0, .002), (.013, .002), (.016, 0)], pol(r, a0 + (a1 - a0) * f), mat="steel", seg=10, chamfer=0)
g.ring(2.74, 2.68, .10, (0, 0, -.045), mat="dark", seg=96, bevel=.004)
g.ring(2.04, 1.98, .10, (0, 0, -.045), mat="dark", seg=96, bevel=.004)
for i in range(300):             # the grating round the pool
    a = 360 * i / 300; g.box((.66, .005, .045), pol(2.36, a, -.026), Matrix.Rotation(rad(a), 3, 'Z'), "grate", 0, 0, 9)
for r in (2.16, 2.30, 2.44, 2.58):
    g.ring(r + .003, r - .003, .02, (0, 0, -.012), mat="grate", seg=96, bevel=0)
g.lathe([(5.3, -.55), (1.9, -.55)], mat="dark", seg=48)
for i, r in enumerate((2.18, 2.34, 2.52)):
    g.torus(r, .04 + .012 * i, (0, 0, -.32 + .03 * i), mat=("copper", "rust", "steel")[i], seg=96, sides=10)
done(g)

g = Group("pool")
g.lathe([(2.0, -.1), (2.0, .26), (1.96, .30), (1.76, .30), (1.72, .26), (1.72, -.9), (1.80, -1.0), (1.80, -4.0)], mat="pool", seg=96, chamfer=.012)
g.ring(2.015, 1.70, .035, (0, 0, .305), mat="brass", seg=96, bevel=.008)
g.bolt_ring(1.86, 36, (0, 0, .322), (0, 0, 1), .017, "brass")
for i in range(10):              # fenders the bells have been hitting for years
    a = 36 * i + 8; g.box((.10, .22, .55), pol(1.70, a, -.25), Matrix.Rotation(rad(a), 3, 'Z'), "rubber", .03)
# guard rail, open towards the console
for s0, s1 in ((-62, 42), (138, 242)):
    n = 7
    for i in range(n):
        a = s0 + (s1 - s0) * i / (n - 1)
        g.cyl(.021, .82, pol(2.10, a, .41), mat="dark", seg=12); g.lathe([(0, .02), (.05, .015), (.06, 0)], pol(2.10, a, 0), mat="dark", seg=16)
        g.sphere(.028, pol(2.10, a, .83), mat="brass", seg=12, wear=.6)
    for z, m, r in ((.80, "brass", .019), (.44, "dark", .013)):
        g.tube([pol(2.10, s0 + (s1 - s0) * i / 30, z) for i in range(31)], r, m, 10, wear=.5)
done(g)
marker("pool", (0, 0, -.30))
done_ladder = Group("ladder")
for s in (-.2, .2):
    a = 262; o_ = out(a); t_ = Vector((-o_.y, o_.x, 0))
    done_ladder.tube([pol(1.98, a, .02) + t_ * s, pol(1.98, a, .75) + t_ * s, pol(1.60, a, .75) + t_ * s, pol(1.60, a, -1.6) + t_ * s], .018, "steel", 10, .1, .4)
for i in range(6):
    p = pol(1.60, 262, .05 - .28 * i); t_ = Vector((-out(262).y, out(262).x, 0))
    done_ladder.tube([p - t_ * .2, p + t_ * .2], .014, "steel", 8, wear=.7)
done(done_ladder)

# ------------------------------------------------------------------ pipes and cable along the walls
g = Group("pipes")
def wall_pipe(a0, a1, z, r, d, mat, clips=True, flanges=()):
    n = max(8, int(abs(a1 - a0) / 3))
    g.tube([pol(R - d, a0 + (a1 - a0) * i / n, z) for i in range(n + 1)], r, mat, 14, wear=.18)
    if clips:
        for a in [k * 30 + 15 for k in range(-12, 24)]:
            if min(a0, a1) < a - 5 < max(a0, a1):
                p = pol(R - d, a - 5, z); o_ = out(a - 5); t_ = Vector((-o_.y, o_.x, 0))
                g.torus(r * 1.15, r * .16, p, kit._look(t_), "steel", 20, 6)
                g.box((d, .03, .012), p + o_ * d * .5 - Vector((0, 0, r * 1.2)), Matrix.Rotation(rad(a - 5), 3, 'Z'), "steel", .002)
    for a in flanges:
        o_ = out(a); g.flange(pol(R - d, a, z), (-o_.y, o_.x, 0), r, mat)
wall_pipe(-66, 58, 2.98, .075, .33, "rust", flanges=(-38, 10, 40))
wall_pipe(-66, 58, 2.80, .035, .30, "copper")
wall_pipe(-66, 58, 2.70, .022, .28, "brass")
wall_pipe(122, 246, 2.98, .075, .33, "wall", flanges=(150, 200, 232))
wall_pipe(122, 246, 2.82, .030, .29, "copper")
wall_pipe(-60, 50, .20, .05, .12, "rust", flanges=(-20,))
wall_pipe(196, 246, .20, .05, .12, "rust")
# risers with the valves that burst (markers carry the joint and the wheel)
for i, (a, z) in enumerate(((33, 1.35), (-20, 1.15), (158, 1.30), (228, 1.25))):
    o_ = out(a); p = pol(R - .33, a)
    g.tube([p + Vector((0, 0, 2.98)), p + Vector((0, 0, .02))], .055, "rust", 16, wear=.2)
    g.flange(p + Vector((0, 0, z + .62)), (0, 0, 1), .055, "rust"); g.flange(p + Vector((0, 0, z - .42)), (0, 0, 1), .055, "rust")
    g.lathe([(.055, -.16), (.10, -.12), (.115, 0), (.10, .12), (.055, .16)], p + Vector((0, 0, z)), mat="dark", seg=24)       # valve body
    g.cyl(.062, .16, p - o_ * .13 + Vector((0, 0, z)), kit._look(-o_), "dark", 20); g.cyl(.085, .022, p - o_ * .20 + Vector((0, 0, z)), kit._look(-o_), "brass", 20)
    g.bolt_ring(.068, 6, p - o_ * .212 + Vector((0, 0, z)), -o_, .008, "steel")
    g.cyl(.013, .16, p - o_ * .28 + Vector((0, 0, z)), kit._look(-o_), "steel", 12)
    marker("valve_%d" % i, p - o_ * .36 + Vector((0, 0, z)), kit._look(-o_)); marker("burst_%d" % i, p - o_ * .06 + Vector((0, 0, z + .62)), a - 90)
# electric conduit and slack cable
def slack(p, q, sag, r=.011, mat="rubber", n=14):
    p, q = Vector(p), Vector(q)
    g.tube([p.lerp(q, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, mat, 8, wear=.03)
for k in range(26):
    a = 122 + rng.uniform(0, 116); b = a + rng.uniform(8, 26)
    slack(pol(R - .26, a, 2.62 + rng.uniform(0, .1)), pol(R - .26, min(b, 246), 2.62 + rng.uniform(0, .1)), rng.uniform(.03, .22), rng.uniform(.007, .014))
for k in range(9):
    a = 58 + rng.uniform(-2, 2); slack(dome(a, .5), pol(R - .22, 57 + k * .5, 1.05), rng.uniform(-.25, -.05), rng.uniform(.008, .013))
    slack(dome(123, .45 + .03 * k), pol(R - .22, 124 + k * .6, 1.0), rng.uniform(-.25, -.05), rng.uniform(.008, .013))
for k in range(5):               # to the hoist
    slack(dome(200 + 9 * k, .35), pol(RT + .05, 200 + 9 * k, TOP - .1), .35 + .1 * k, .012)
done(g)

# ------------------------------------------------------------------ the console under the window
g = Group("console")
g.xf = facing(90)
F = -R        # local: +Y towards the window, so the wall is at y=+R; we stand at y about 3.6
Y0 = 4.18
def desk_x(x): return math.sqrt(max(0.0, (R - .06) ** 2 - x * x))
prof = [(-.02, 0), (-.02, .10), (.10, .14), (.10, .74), (-.06, .80), (-.06, .86), (.62, 1.00), (.80, 1.00)]
W = 1.92
g.box((2 * W, .78, .10), (0, Y0 + .40, .05), mat="dark", bevel=.012)
g.box((2 * W - .06, .66, .66), (0, Y0 + .46, .43), mat="green", bevel=.010, cut=.35)
for i in range(6):
    x = -W + .19 + (2 * W - .38) * i / 5
    if i < 5:
        cx = x + (2 * W - .38) / 10
        g.box(((2 * W - .38) / 5 - .05, .018, .50), (cx, Y0 + .123, .43), mat="green", bevel=.006, inset=.025, cut=.3)
        for sx in (-1, 1):
            for z in (.23, .63): g.bolt((cx + sx * .30, Y0 + .113, z), (0, -1, 0), .010, "brass")
        if i in (1, 3):
            for j in range(9): g.box((.34, .012, .012), (cx, Y0 + .11, .30 + .032 * j), (rad(35), 0, 0), "dark", .003, 0)
tilt = rad(12)
g.box((2 * W + .06, .80, .05), (0, Y0 + .33, .90), (tilt, 0, 0), "dark", .012, .03, .3)
g.tube([(-W - .02, Y0 - .10, .79), (W + .02, Y0 - .10, .79)], .024, "brass", 14, wear=.75)
for x in (-W + .05, -.62, .62, W - .05):
    g.tube([(x, Y0 - .10, .79), (x, Y0 + .02, .80)], .012, "brass", 10)
    g.sphere(.030, (x, Y0 - .10, .79), mat="brass", seg=14, wear=.6)
# scope: a hooded tube set into the desk
sc_c = Vector((0, Y0 + .40, 1.10)); srot = Matrix.Rotation(rad(48), 3, 'X')      # its axis leans back to the operator
g.lathe([(.40, -.30), (.40, -.02), (.435, .0), (.435, .055), (.395, .085), (.352, .085), (.335, .035), (.335, -.02)], sc_c, srot, "brass", 72, .007)
g.lathe([(.335, .0), (.352, .045), (.335, .05), (.328, .01)], sc_c, srot, "rubber", 72, .003, closed=True)
g.bolt_ring(.415, 16, sc_c + srot @ Vector((0, 0, .072)), srot @ Vector((0, 0, 1)), .011, "steel")
g.lathe([(.47, -.34), (.47, -.20), (.42, -.12), (.40, -.12)], sc_c, srot, "dark", 64, .01)
for s in (-1, 1):
    g.box((.03, .34, .26), (s * .455, Y0 + .40, 1.00), (tilt, 0, 0), "dark", .008)
marker("scope", g.xf @ (sc_c + srot @ Vector((0, 0, .012))), g.xf.to_3x3() @ srot)
# the program rack: six rows, each a condition socket and an order socket
rk = Vector((-1.18, Y0 + .44, 1.36)); rrot = Matrix.Rotation(rad(90 - 14), 3, 'X') ; PW, PH, GAP = .150, .108, .012
def rp(x, y, z=0): return rk + rrot @ Vector((x, y, z))
g.box((.62, .92, .07), rp(0, 0, -.045), rrot, "dark", .012, .02, .25)
g.box((.50, .82, .012), rp(0, 0, -.004), rrot, "steel", .004, .015, .25)
for s in (-1, 1):
    g.box((.035, .92, .10), rp(s * .30, 0, -.02), rrot, "brass", .010, .008, .3)
    for i in range(7): g.bolt(rp(s * .30, -.40 + .8 * i / 6, .03), rrot @ Vector((0, 0, 1)), .009, "steel")
g.box((.64, .05, .11), rp(0, .455, -.015), rrot, "brass", .012); g.box((.64, .05, .11), rp(0, -.455, -.015), rrot, "brass", .012)
for i in range(6):
    y = .345 - i * .138
    for cx in (-.105, .105):
        for s in (-1, 1):
            g.box((.010, PH + .02, .022), rp(cx + s * (PW / 2 + .008), y, .010), rrot, "brass", .003, 0)
        g.box((PW + .026, .010, .026), rp(cx, y - PH / 2 - .008, .012), rrot, "brass", .003, 0)
        marker("sock_%d_%s" % (i, "c" if cx < 0 else "a"), g.xf @ rp(cx, y, .012), g.xf.to_3x3() @ rrot)
    g.tube([rp(-.022, y, .006), rp(.022, y, .006)], .006, "copper", 8)       # the link from "when" to "do"
    marker("pilot_%d" % i, g.xf @ rp(-.222, y, .012), g.xf.to_3x3() @ rrot)
    g.lathe([(.018, 0), (.018, .012), (.012, .014)], rp(-.222, y, 0), rrot, "brass", 20, .002)
marker("rack", g.xf @ rp(0, 0, 0), g.xf.to_3x3() @ rrot)
g.box((.50, .10, .42), rp(0, .0, 0) + Vector((0, .16, -.22)), mat="dark", bevel=.01)
# right wing: the ping's pedestal, then the hydrophone: a bearing ring the operator turns to listen
x = .86
g.lathe([(.15, 0), (.15, .03), (.11, .06), (.085, .16), (.10, .19), (0, .19)], (x, Y0 + .30, .90), mat="dark", seg=40, chamfer=.006)
g.bolt_ring(.13, 8, (x, Y0 + .30, .93), (0, 0, 1), .009, "brass"); marker("ping", g.xf @ Vector((x, Y0 + .30, 1.09)))
hx = 1.46; hrot = Matrix.Rotation(rad(62), 3, 'X'); hc = Vector((hx, Y0 + .34, 1.20))
g.lathe([(0, -.05), (.275, -.05), (.29, -.03), (.29, .0), (.265, .012), (.0, .012)], hc, hrot, "dark", 72, .006)
g.ring(.29, .262, .03, hc + hrot @ Vector((0, 0, .008)), hrot, "brass", 72)
for i in range(36):
    a_ = TAU * i / 36; l = .030 if i % 9 == 0 else (.020 if i % 3 == 0 else .011)
    g.box((.004, l, .004), hc + hrot @ Vector(((.252 - l / 2) * math.sin(a_), (.252 - l / 2) * math.cos(a_), .013)), hrot @ Matrix.Rotation(-a_, 3, 'Z'), "brass", 0, 0, 9)
g.box((.16, .16, .26), hc + Vector((0, .10, -.18)), mat="dark", bevel=.012)
g.lathe([(0, 0), (.085, 0), (.095, .012), (.095, .035), (.085, .045), (.078, .038), (.078, .010), (0, .010)], hc + Vector((0, .13, .40)), Matrix.Rotation(rad(82), 3, 'X'), "brass", 40, .004)
g.cyl(.018, .22, hc + Vector((0, .15, .24)), mat="brass", seg=16)
marker("hydro", g.xf @ (hc + hrot @ Vector((0, 0, .014))), g.xf.to_3x3() @ hrot); marker("hydro_gauge", g.xf @ (hc + Vector((0, .13, .40)) + Matrix.Rotation(rad(82), 3, 'X') @ Vector((0, 0, .013))), g.xf.to_3x3() @ Matrix.Rotation(rad(82), 3, 'X'))
# the headphones' hook and lead
g.tube([(hx + .30, Y0 + .22, 1.02), (hx + .30, Y0 + .14, 1.05), (hx + .30, Y0 + .10, 1.09)], .008, "brass", 8, .02, .6); marker("phones", g.xf @ Vector((hx + .30, Y0 + .115, 1.05)))
done(g)

# ------------------------------------------------------------------ the chart table, east: a pen draws his track
g = Group("chart"); g.xf = facing(15)
y = 4.42; tl = rad(24); trot = Matrix.Rotation(tl, 3, 'X'); tc = Vector((0, y, 1.02))
def tp(a, b, c=0): return tc + trot @ Vector((a, b, c))
g.box((1.46, .92, .05), tc, trot, "wood", .010, .03, .2)
for sx in (-1, 1):
    g.box((.05, .98, .09), tp(sx * .75, 0, .005), trot, "brass", .010)
    g.box((.07, .07, 1.1), (sx * .62, y + .34, .55), mat="dark", bevel=.008); g.box((.07, .07, .80), (sx * .62, y - .34, .40), mat="dark", bevel=.008)
    g.tube([(sx * .62, y - .34, .22), (sx * .62, y + .34, .22)], .018, "steel", 10)
    g.cyl(.030, 1.50, tp(0, sx * .44, .035), trot @ Matrix.Rotation(rad(90), 3, 'Y'), "brass", 24)      # the rollers
    g.sphere(.042, tp(.80, sx * .44, .035), mat="brass", seg=16, wear=.6)
g.box((1.5, .05, .06), tp(0, -.495, .0), trot, "brass", .010); g.box((1.5, .05, .06), tp(0, .495, .0), trot, "brass", .010)
g.box((1.30, .08, .02), tp(0, -.56, -.01), trot, "wood", .005); marker("chart_tray", g.xf @ tp(0, -.56, .01), 15 - 90)
for sx in (-1, 1): g.box((.022, .80, .022), tp(sx * .68, 0, .048), trot, "steel", .004)
marker("chart", g.xf @ tp(0, 0, .030), g.xf.to_3x3() @ trot)
g.tube([(-.55, y + .42, 1.05), (-.55, y + .46, 1.75), (-.15, y + .10, 1.98)], .013, "brass", 10, .12, .5); marker("chart_lamp", g.xf @ Vector((-.15, y + .10, 1.98)), 15 - 90)
done(g)

# ------------------------------------------------------------------ the winch, beside the crane post
g = Group("winch"); g.xf = Matrix.Translation(pol(2.95, 26)) @ Matrix.Rotation(rad(26 + 90), 4, 'Z')
g.box((.86, .56, .07), (0, 0, .035), mat="dark", bevel=.010)
for s_ in (-1, 1):
    g.box((.06, .40, .62), (s_ * .33, 0, .38), mat="green", bevel=.016); g.lathe([(.04, -.05), (.12, -.05), (.12, .05), (.04, .05)], (s_ * .33, 0, .62), (0, rad(90), 0), "green", 32, .008, closed=True)
    g.bolt_ring(.09, 6, (s_ * .38, 0, .62), (s_, 0, 0), .010, "brass")
    for t_ in (-1, 1): g.bolt((s_ * .37, t_ * .22, .07), (0, 0, 1), .017)
g.box((.20, .30, .30), (.50, 0, .24), mat="green", bevel=.018); marker("drum", g.xf @ Vector((0, 0, .62)), 26 + 90)
g.tube([(-.30, .25, .07), (-.30, .25, .95), (.30, .25, .95), (.30, .25, .07)], .018, "steel", 10, .08, .5)
g.lathe([(0, 0), (.105, 0), (.118, .012), (.118, .045), (.106, .055), (.098, .046), (.098, .010), (0, .010)], (0, -.20, 1.02), kit._look((0, -.8, .6)), "brass", 48, .004)
g.box((.07, .30, .05), (0, -.06, .97), (rad(-10), 0, 0), "dark", .008); marker("tension", g.xf @ (Vector((0, -.20, 1.02)) + kit._look((0, -.8, .6)) @ Vector((0, 0, .013))), g.xf.to_3x3() @ kit._look((0, -.8, .6)).to_matrix())
done(g)

# plate wall: a pegged board on the bay to the left of the console
g = Group("plateboard"); g.xf = facing(137)
bx, by, bz = 0.0, R - .30, 1.38
g.box((1.50, .05, 1.16), (bx, by + .05, bz), mat="wood", bevel=.008, cut=.25)
for s in (-1, 1): g.box((.05, .08, 1.24), (bx + s * .765, by + .04, bz), mat="brass", bevel=.010)
for s in (-1, 1): g.box((1.58, .08, .05), (bx, by + .04, bz + s * .60), mat="brass", bevel=.010)
for s in (-1, 1):
    for t in (-1, 1): g.box((.06, .22, .06), (bx + s * .6, by + .16, bz + t * .45), mat="dark", bevel=.006)
n = 0
for row in range(5):
    for col in range(6):
        x = bx - .60 + .24 * col; z = bz + .42 - .21 * row
        g.box((.16, .035, .014), (x, by + .008, z - .062), mat="brass", bevel=.004, inset=0)
        for s in (-1, 1): g.cyl(.006, .03, (x + s * .06, by + .012, z + .064), (rad(90), 0, 0), "brass", 10)
        marker("peg_%02d" % n, g.xf @ Vector((x, by + .004, z)), g.xf.to_3x3() @ FACE); n += 1
g.box((1.5, .16, .03), (bx, by - .02, bz - .66), mat="wood", bevel=.006); marker("shelf", g.xf @ Vector((bx, by - .03, bz - .64)), 47)
done(g)

# ------------------------------------------------------------------ generator, west
g = Group("generator"); g.xf = facing(182)
gy = 4.25
g.box((2.3, 1.05, .12), (0, gy, .06), mat="dark", bevel=.015)
for i in range(4):
    for s in (-1, 1): g.bolt((-1.05 + .7 * i, gy + s * .45, .12), (0, 0, 1), .022)
for s in (-.26, .26):            # bearing pedestals for the flywheel
    g.box((.10, .34, .62), (-.45 + s, gy, .42), mat="green", bevel=.02)
    g.lathe([(.05, -.07), (.13, -.07), (.13, .07), (.05, .07)], (-.45 + s, gy, .78), (0, rad(90), 0), "green", 32, .008, closed=True)
    g.bolt_ring(.10, 6, (-.45 + s * 1.28, gy, .78), (math.copysign(1, s), 0, 0), .010, "brass")
g.lathe([(0, -.44), (.36, -.44), (.40, -.40), (.40, .40), (.36, .44), (0, .44)], (.52, gy, .66), (0, rad(90), 0), "green", 48, .012)        # dynamo
for i in range(13): g.ring(.425, .39, .018, (.52 - .30 + .05 * i, gy, .66), (0, rad(90), 0), "green", 48, .003)
g.box((.8, .5, .30), (.52, gy, .26), mat="green", bevel=.02)
g.cyl(.045, 1.1, (-.1, gy, .78), (0, rad(90), 0), "steel", 20)
g.lathe([(.0, .0), (.17, .0), (.19, -.03), (.19, -.20), (.0, -.20)], (.98, gy, .66), (0, rad(-90), 0), "brass", 32, .006)
g.box((.34, .28, .22), (.52, gy - .05, 1.16), mat="dark", bevel=.014)
for k in range(3): g.tube([(.42 + .1 * k, gy + .05, 1.26), (.42 + .1 * k, gy + .25, 1.6), (.42 + .1 * k, R - .3, 1.9), (.42 + .1 * k, R - .3, 2.6)], .018, "rubber", 10, .15)
marker("flywheel", g.xf @ Vector((-.45, gy, .78)), 92); marker("crank", g.xf @ Vector((-.98, gy, .78)), 92)
g.lathe([(.06, 0), (.10, .02), (.10, .20), (.05, .22)], (-.98 + .06, gy, .78), (0, rad(90), 0), "green", 28, .006)
g.box((.10, .26, .62), (-.88, gy, .42), mat="green", bevel=.02)
done(g)

g = Group("switchboard"); g.xf = facing(212)
y = R - .30
g.box((1.10, .10, 1.45), (0, y + .06, 1.38), mat="slate", bevel=.008, cut=.25)
for s in (-1, 1): g.box((.06, .22, 2.1), (s * .60, y + .10, 1.10), mat="dark", bevel=.01)
g.box((1.26, .24, .06), (0, y + .10, 2.14), mat="dark", bevel=.01)
for i, x in enumerate((-.30, .06)):          # knife-switch jaws
    for z in (1.02, 1.42):
        g.box((.10, .05, .07), (x - .0, y - .01, z), mat="slate", bevel=.006)
        for s in (-1, 1): g.box((.008, .075, .055), (x + s * .014, y - .05, z), mat="copper", bevel=.002, inset=0)
marker("main_switch", g.xf @ Vector((-.12, y - .05, 1.02)), 122)
for i in range(3):                              # gauges
    c = Vector((-.30 + .30 * i, y - .01, 1.86)); q = kit._look((0, -1, 0))
    g.lathe([(.0, 0), (.115, 0), (.125, .015), (.125, .05), (.112, .06), (.104, .05), (.104, .012), (0, .012)], c, q, "brass", 40, .004)
    marker("gauge_%d" % i, g.xf @ (c + Vector((0, -.016, 0))), g.xf.to_3x3() @ FACE)
for i in range(5):                              # porcelain fuses
    c = Vector((.34, y - .02, .92 + .13 * i)); g.cyl(.03, .10, c, (0, rad(90), 0), "porcelain", 20, .006)
    for s in (-1, 1): g.cyl(.033, .018, c + Vector((s * .05, 0, 0)), (0, rad(90), 0), "copper", 20)
for i in range(4): g.tube([(-.4 + .1 * i, y + .02, .66), (-.4 + .1 * i, y + .02, .3 + .02 * i), (-.4 + .1 * i, y + .2, .1)], .014, "rubber", 8, .08)
marker("sparks", g.xf @ Vector((-.12, y - .08, 1.42)), 122)
done(g)

# ------------------------------------------------------------------ crane pedestal, by the pool
g = Group("crane_post"); cpos = pol(2.95, 48); g.xf = Matrix.Translation(cpos) @ Matrix.Rotation(rad(48 + 90), 4, 'Z')   # local -Y faces outwards (the operator), +Y the pool... 
g.lathe([(.24, 0), (.24, .03), (.19, .06), (.13, .12), (.115, .70), (.17, .80), (.17, .84), (0, .84)], mat="green", seg=40, chamfer=.008)
g.bolt_ring(.215, 8, (0, 0, .03), (0, 0, 1), .014, "brass")
g.box((.52, .34, .20), (0, 0, .92), mat="green", bevel=.018)
g.box((.56, .38, .03), (0, 0, 1.03), mat="brass", bevel=.008)
g.ring(.075, .05, .02, (-.13, 0, 1.05), mat="brass", seg=32)
g.box((.06, .22, .012), (-.13, 0, 1.052), mat="dark", bevel=.002, inset=0)
for i in range(5): g.box((.10, .006, .02), (-.13, -.10 + .05 * i, 1.055), mat="brass", bevel=.001, inset=0)
marker("crane_lever", g.xf @ Vector((-.13, 0, .98)), 48 + 90); marker("release", g.xf @ Vector((.14, 0, 1.045)), 48 + 90)
g.lathe([(.045, 0), (.045, .03), (.03, .04)], (.14, 0, 1.045), mat="brass", seg=28); marker("latch_lamp", g.xf @ Vector((.03, .10, 1.05)))
g.lathe([(.022, 0), (.022, .012), (.015, .014)], (.03, .10, 1.045), mat="brass", seg=20, chamfer=.002)
done(g)

# ------------------------------------------------------------------ the rail the bells travel on
g = Group("rail")
for x in (-.13, .13):
    g.sweep(I(.035, .10, .012), [(x, y, 4.42) for y in (1.0, .4, 0, -1, -2, -2.8, -3.25)], "dark", normal_hint=(0, 0, 1))
for y in (.9, -.35, -1.5, -2.6):
    g.box((.42, .06, .05), (0, y, 4.55), mat="dark", bevel=.006)
    zt = 5.3 if abs(y) < 1 else dome(270, .45 if y > -2 else .22).z
    for s in (-1, 1): g.cyl(.016, zt - 4.5, (s * .17, y, (zt + 4.5) / 2), mat="steel", seg=10)
g.box((.5, .5, .32), (0, 0, 4.78), mat="green", bevel=.02); g.cyl(.17, .62, (0, 0, 4.80), (0, rad(90), 0), "steel", 32)
for s in (-1, 1): g.cyl(.24, .05, (s * .29, 0, 4.80), (0, rad(90), 0), "brass", 40)
g.box((.34, .26, .26), (.52, 0, 4.80), mat="dark", bevel=.02)
marker("hoist", (0, 0, 4.62)); marker("queue", (0, -2.55, 4.42))
done(g)

# ------------------------------------------------------------------ memorial: a lamp for every Robbie sent
g = Group("memorial"); g.xf = facing(-52 + 360)
y = R - .22
g.box((1.72, .06, .98), (0, y, 1.62), mat="wood", bevel=.012, cut=.25)
g.box((1.80, .075, .045), (0, y, 2.12), mat="brass", bevel=.010); g.box((1.80, .075, .045), (0, y, 1.12), mat="brass", bevel=.010)
for s in (-1, 1): g.box((.045, .075, 1.0), (s * .88, y, 1.62), mat="brass", bevel=.010)
n = 0
for r in range(5):
    for c in range(9):
        p = Vector((-.72 + .18 * c, y - .03, 2.0 - .19 * r)); q = kit._look((0, -1, 0))
        g.lathe([(.034, 0), (.036, .010), (.026, .018), (.020, .018)], p, q, "brass", 20, .002); marker("soul_%02d" % n, g.xf @ (p + Vector((0, -.016, 0))), g.xf.to_3x3() @ FACE); n += 1
g.box((1.7, .20, .03), (0, y - .09, 1.04), mat="wood", bevel=.008); marker("altar", g.xf @ Vector((0, y - .10, 1.06)), -142)
done(g)

# ------------------------------------------------------------------ pneumatic post, east
g = Group("post"); g.xf = facing(-9 + 360)
y = R - .30
g.tube([(0, y, 3.6), (0, y, 1.62)], .075, "brass", 24, wear=.2)
for z in (3.0, 2.3, 1.72): g.ring(.095, .074, .05, (0, y, z), mat="copper", seg=32)
g.lathe([(.075, .55), (.12, .50), (.15, .40), (.15, .05), (.17, .02), (.17, 0), (0, 0)], (0, y, 1.16), mat="brass", seg=40, arc=rad(250), rot=(0, 0, rad(-215 + 180)), chamfer=.004)
g.box((.46, .36, .05), (0, y - .02, 1.13), mat="dark", bevel=.012); g.box((.36, .28, .02), (0, y - .02, 1.165), mat="leather", bevel=.006)
for s in (-1, 1): g.tube([(s * .18, y + .0, 1.12), (s * .18, y + .22, .72)], .016, "dark", 10)
marker("post", g.xf @ Vector((0, y - .06, 1.20)), -99); marker("post_top", g.xf @ Vector((0, y, 2.2)), -99)
done(g)

# ------------------------------------------------------------------ sector wheel, between post and console
g = Group("sector_stand"); g.xf = facing(48)
y = R - .16
g.lathe([(0, 0), (.36, 0), (.38, .02), (.38, .06), (.35, .08), (0, .08)], (0, y, 1.62), kit._look((0, -1, 0)), "dark", 64, .008)
g.bolt_ring(.355, 15, (0, y - .08, 1.62), (0, -1, 0), .010, "brass")
marker("sector", g.xf @ Vector((0, y - .09, 1.62)), g.xf.to_3x3() @ FACE)
g.box((.05, .09, .10), (0, y - .10, 2.03), mat="red", bevel=.015)
done(g)

# ------------------------------------------------------------------ corridor and cabin, south
g = Group("corridor")
CY0, CY1, CR = -5.12, -8.7, 1.18
def tun(a, y, r=CR): return Vector((r * math.sin(a), y, 1.02 + r * math.cos(a)))
g.grid(lambda u, v: tun(TAU * u, CY0 + (CY1 - CY0) * v), 40, 14, "wall", toward=(0, -6.95, 1.02))
for y in (-5.7, -6.6, -7.5, -8.4):
    g.sweep(I(.05, .11, .014), [tun(TAU * i / 48, y) for i in range(48)], "dark", normal_hint=lambda p: (Vector((0, p.y, 1.02)) - p), closed_path=True)
    for i in range(40):
        for s in (-.09, .09):
            p = tun(TAU * i / 40, y + s); g.rivet(p, Vector((0, p.y, 1.02)) - p, .010, "wall")
g.box((1.08, 3.7, .03), (0, -6.95, .0), mat="floor", bevel=.004, cut=.4)
for s in (-1, 1): g.box((.04, 3.7, .07), (s * .55, -6.95, -.01), mat="dark", bevel=.005)
for i, (a, r, m) in enumerate(((-62, .045, "rust"), (-50, .022, "copper"), (58, .03, "brass"), (68, .014, "rubber"), (72, .012, "rubber"), (76, .014, "rubber"))):
    d = CR - .13; g.tube([tun(rad(a), -5.2, d), tun(rad(a), -8.6, d)], r, m, 12)
# door frame on the hall side
g.sweep([(-.05, 0), (.05, 0), (.05, .10), (-.05, .10)], [on_wall(270, *(lambda p: (p[0] * 1.06, 1.06 + p[1] * 1.03))(door(TAU * i / 64)), .02) for i in range(64)], "dark", normal_hint=lambda p: Vector((0, 1, 0)), closed_path=True)
done(g)

g = Group("cabin")
KY, KR = -10.55, 2.0
def cab(a, z): return Vector((KR * math.cos(a), KY + KR * math.sin(a), z))
g.grid(lambda u, v: cab(rad(90 + 34) + rad(292) * u, 2.35 * v), 40, 8, "wall", toward=(0, KY, 1.2))
g.grid(lambda u, v: Vector(((KR * (1 - v)) * math.cos(TAU * u), KY + KR * (1 - v) * math.sin(TAU * u), 2.35 + .45 * math.sin(v * math.pi / 2))), 48, 8, "crown", toward=(0, KY, .5))
g.grid(lambda u, v: Vector((-1.12 + 2.24 * u, -8.62 - .28 * abs(2 * u - 1) ** 2 * 0 - .27 * v * (abs(2 * u - 1) > .52), 2.05 + .3 * v)), 12, 2, "wall", toward=(0, KY, 1))
for s in (-1, 1): g.box((.72, .06, 2.45), (s * .91, -8.76, 1.2), (0, 0, s * rad(-6)), mat="wall", bevel=.004); g.box((.10, .14, 2.4), (s * 1.16, -8.90, 1.2), (0, 0, s * rad(-34)), mat="dark", bevel=.01)
g.box((1.2, .06, .45), (0, -8.74, 2.18), mat="wall", bevel=.004)
g.grid(lambda u, v: Vector((KR * v * math.cos(TAU * u), KY + KR * v * math.sin(TAU * u), .0)), 40, 5, "floor", toward=(0, KY, 9))
for a in (150, 190, 230, 270, 310, 350, 30):
    g.sweep(I(.045, .10, .012), [cab(rad(a), z) for z in (0, .6, 1.2, 1.8, 2.35)] , "dark", normal_hint=lambda p: Vector((0, KY, p.z)) - p)
# bunk on the west side
bz = .48
g.xf = Matrix.Translation((-1.18, KY - .1, 0))
g.box((.82, 1.95, .05), (0, 0, bz - .06), mat="dark", bevel=.01)
for s in (-1, 1):
    g.tube([(s * .39, -.95, 0), (s * .39, -.95, .78), (s * .39, .95, .78 - .2), (s * .39, .95, 0)], .02, "steel", 10, .08, .4)
g.tube([(-.39, -.95, .78), (.39, -.95, .78)], .02, "steel", 10, wear=.4)
g.xf = Matrix.Identity(4)
# five coat hooks
for i in range(5):
    a = rad(292 + 13 * i); p = cab(a, 1.62); n = (Vector((0, KY, 1.62)) - p).normalized()
    g.box((.05, .02, .09), p + n * .012, kit._look(n).to_matrix() @ Matrix.Rotation(rad(90), 3, 'X'), "brass", .004)
    g.tube([p + n * .02, p + n * .08 - Vector((0, 0, .03)), p + n * .10 + Vector((0, 0, .02))], .007, "brass", 8, .02, .6); marker("hook_%d" % i, p + n * .08)
# locker shelf and a pipe berth of bare springs above
g.box((.95, .30, .03), (1.35, KY + .95, 1.05), (0, 0, rad(-38)), "wood", .006); marker("cabin_shelf", (1.35, KY + .95, 1.07), -38)
g.tube([(-1.95, KY + .2, 2.1), (0, KY - 1.95, 2.1), (1.9, KY - .3, 2.1)], .03, "copper", 12, .9)
marker("bunk", (-1.18, KY - .1, bz)); marker("spawn", (-.35, KY + .1, 0)); marker("cabin_lamp", (.0, KY, 2.62)); marker("corridor_lamp", (0, -7.05, 2.08))
done(g)

# ------------------------------------------------------------------ bench and clutter by the memorial/east
g = Group("bench"); g.xf = facing(-27 + 360)
y = 4.35
g.box((1.5, .62, .06), (0, y, .88), mat="wood", bevel=.010, cut=.25)
for sx in (-1, 1):
    for sy in (-1, 1): g.box((.07, .07, .86), (sx * .66, y + sy * .24, .43), mat="dark", bevel=.008)
g.box((1.36, .5, .03), (0, y, .24), mat="wood", bevel=.006)
g.box((.16, .22, .12), (-.52, y - .22, .97), mat="rust", bevel=.012); g.box((.16, .05, .09), (-.52, y - .37, .99), mat="rust", bevel=.01); g.cyl(.012, .26, (-.52, y - .40, .955), (rad(90), 0, 0), "steel", 10)
g.tube([(-.60, y - .52, .955), (-.44, y - .52, .955)], .007, "steel", 8)
marker("bench", g.xf @ Vector((0, y, .91)), -117); marker("bench_lamp", g.xf @ Vector((.1, y + .1, 2.1)))
done(g)

g = Group("lamps")
for i, a in enumerate((45, -45, 135, 225, 0, 180)):         # caged bulkhead lamps on the ribs
    a += 0 if i < 4 else 15 * (1 if i == 5 else -1); o_ = out(a); p = pol(R - .27, a, 2.38); q = kit._look(-o_)
    g.lathe([(0, 0), (.105, 0), (.11, .015), (.11, .035), (.085, .045), (0, .045)], p, q, "dark", 32, .005)
    for k in range(3):
        an = TAU * k / 6; d_ = q @ Vector((math.cos(an), math.sin(an), 0)); n_ = q @ Vector((0, 0, 1))
        g.tube([p + d_ * .085 + n_ * .04, p + d_ * .078 + n_ * .12, p + n_ * .165, p - d_ * .078 + n_ * .12, p - d_ * .085 + n_ * .04], .0045, "brass", 6, .05, .4)
    g.torus(.082, .0045, p + q @ Vector((0, 0, .09)), q, "brass", 28, 6)
    marker("bulb_%d" % i, p + q @ Vector((0, 0, .085)), a - 90)
for i, (x, y, z) in enumerate(((-2.55, 1.0, 3.55), (2.55, .6, 3.55))):      # floods hanging on rods
    top = dome(math.degrees(math.atan2(y, x)), .42).z + .25
    g.cyl(.012, top - z - .2, (x, y, (top + z + .2) / 2), mat="steel", seg=10)
    g.lathe([(.03, .24), (.05, .22), (.06, .12), (.10, .09), (.27, -.06), (.285, -.075), (.28, -.08), (.255, -.062), (.09, .07), (0, .08)], (x, y, z), mat="green", seg=48, chamfer=.003)
    marker("flood_%d" % i, (x, y, z - .01))
cx, cy_ = -1.18, 3.72
g.tube([(-2.02, 4.62, .95), (-2.02, 4.62, 2.05), (-1.55, 4.15, 2.32), (-1.18, 3.86, 2.22)], .012, "brass", 10, .2, .4)
g.lathe([(.02, .12), (.04, .10), (.05, .05), (.12, -.03), (.125, -.04), (.11, -.032), (.04, .035), (0, .04)], (-1.18, 3.86, 2.16), (rad(28), 0, 0), "brass", 36, .002); marker("desk_lamp", (-1.18, 3.86, 2.15))
g.lathe([(.02, .12), (.04, .10), (.05, .05), (.12, -.03), (.125, -.04), (.11, -.032), (.04, .035), (0, .04)], facing(15) @ Vector((-.15, 4.52, 1.95)), Matrix.Rotation(rad(15 - 90), 3, 'Z') @ Matrix.Rotation(rad(-18), 3, 'X'), "brass", 36, .002)
g.cyl(.07, .05, (0, KY, 2.70), mat="dark", seg=24); g.torus(.07, .005, (0, KY, 2.60), mat="brass", seg=24, sides=6)
g.cyl(.05, .04, (0, -7.05, 2.13), mat="dark", seg=20)
g.lathe([(0, 0), (.09, 0), (.10, .02), (.10, .05), (0, .05)], on_wall(270, 0, 2.62, .02), kit._look((0, 1, 0)), "dark", 28, .004); marker("alarm", on_wall(270, 0, 2.62, .13), 180)
done(g)
kit.bake_colors(objs, rays=24, reach=.6)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]), compress=True)
print("tris", sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons))
