"""Everything that moves, is held or is worn: python3 parts.py <out.blend>
Flat things lie with their face towards +Z and their top towards +Y; standing things face -Y."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
import kit
from kit import Group, TAU, rng
kit.reset(); rad = math.radians; objs = []
def done(g, **k): objs.append(g.finish(**k)); return objs[-1]
RX = lambda a: Matrix.Rotation(rad(a), 3, 'X')
RY = lambda a: Matrix.Rotation(rad(a), 3, 'Y')
RZ = lambda a: Matrix.Rotation(rad(a), 3, 'Z')

# ------------------------------------------------------------------ machines
g = Group("flywheel")       # turns about X
g.lathe([(.50, -.07), (.56, -.075), (.56, .075), (.50, .07)], rot=RY(90), mat="dark", seg=80, chamfer=.010, closed=True)
g.ring(.565, .555, .10, rot=RY(90), mat="steel", seg=80, bevel=.002)
for i in range(6):
    a = TAU * i / 6; g.tube([(0, .08 * math.cos(a), .08 * math.sin(a)), (0, .51 * math.cos(a), .51 * math.sin(a))], .030, "dark", 12, wear=.2)
g.lathe([(.045, -.12), (.10, -.12), (.10, .12), (.045, .12)], rot=RY(90), mat="brass", seg=32, chamfer=.008, closed=True)
g.box((.06, .14, .05), (0, .53, 0), mat="red", bevel=.01)
done(g)
g = Group("crank")          # turns about X; the grip sticks out towards -X
g.lathe([(0, -.05), (.05, -.05), (.05, .04), (0, .04)], rot=RY(90), mat="brass", seg=28, chamfer=.006)
g.tube([(-.02, 0, 0), (-.03, 0, .32)], .019, "steel", 12, wear=.4); g.sphere(.032, (-.03, 0, .32), mat="steel", seg=16)
g.tube([(-.03, 0, .32), (-.07, 0, .32)], .012, "steel", 10)
g.lathe([(0, 0), (.018, 0), (.024, .03), (.024, .11), (.018, .14), (0, .14)], (-.07, 0, .32), RY(-90), "red", 24, .004)
done(g)
g = Group("knife")          # main switch: hinged at its foot, about X; blades stand up along Z
for x in (-.18, .18):
    g.box((.012, .036, .46), (x, 0, .22), mat="copper", bevel=.003, inset=.004)
g.box((.44, .03, .035), (0, -.02, .44), mat="slate", bevel=.006)
g.tube([(0, -.03, .44), (0, -.10, .46)], .013, "steel", 10); g.lathe([(0, 0), (.02, 0), (.027, .03), (.024, .10), (.018, .13), (0, .13)], (0, -.09, .46), RX(80), "red", 24, .004)
done(g)
g = Group("valve_wheel"); g.wheel(.115, mat="red", hub="brass", spokes=5, r=.013, lobes=0); done(g)
g = Group("needle")         # points to +Y from its pivot
g.box((.006, .088, .002), (0, .030, .004), mat="black", bevel=.0006, inset=0); g.lathe([(0, .008), (.008, .008), (.010, 0)], mat="brass", seg=16, chamfer=.001); done(g)
g = Group("ping_handle")    # a capstan handle pulled up and let go: slides along Z
g.cyl(.020, .20, (0, 0, -.04), mat="steel", seg=20); g.lathe([(0, .04), (.03, .04), (.05, .07), (.075, .08), (.085, .10), (.075, .12), (.03, .135), (0, .14)], mat="red", seg=48, chamfer=.005)
g.torus(.05, .006, (0, 0, .045), mat="brass", seg=32); done(g)
g = Group("hydro_wheel")    # the listening horn seen from behind: a wheel with a pointer
g.wheel(.205, mat="red", hub="brass", spokes=3, r=.014)
g.box((.022, .10, .010), (0, .195, .004), mat="brass", bevel=.003); g.lathe([(.0, .03), (.03, .03), (.05, .0)], mat="brass", seg=32); done(g)
g = Group("robbie_arrow")   # shows which way he faces, under the wheel
g.box((.012, .12, .003), (0, .10, .0), mat="copper", bevel=.001, inset=0); g.box((.030, .030, .003), (0, .155, 0), RZ(45), "copper", .001, 0); done(g)
g = Group("lever")          # the winch lever: pivots about X at its foot
g.tube([(0, 0, 0), (0, 0, .34)], .014, "steel", 12, wear=.35); g.lathe([(0, 0), (.016, 0), (.026, .03), (.030, .08), (.024, .115), (0, .125)], (0, 0, .33), mat="red", seg=28, chamfer=.004)
g.lathe([(0, .03), (.03, .03), (.034, 0)], mat="brass", seg=24); g.box((.02, .06, .012), (0, 0, .30), mat="brass", bevel=.003); done(g)
g = Group("release")        # a T-handle under a guard: pull straight up
g.cyl(.013, .16, (0, 0, .02), mat="steel", seg=16); g.lathe([(0, -.085), (.016, -.085), (.022, -.06), (.018, 0), (.022, .06), (.016, .085), (0, .085)], (0, 0, .11), RY(90), "red", 24, .004); done(g)
g = Group("drum")           # the cable drum: turns about X
for s in (-1, 1): g.lathe([(.05, -.012), (.285, -.012), (.29, 0), (.285, .012), (.05, .012)], (s * .27, 0, 0), RY(90), "dark", 64, .006, closed=True)
for s in (-1, 1):
    for i in range(6): a = TAU * i / 6; g.cyl(.045, .028, (s * .27, .17 * math.cos(a), .17 * math.sin(a)), RY(90), "steel", 24, .003)
g.cyl(.10, .52, rot=RY(90), mat="steel", seg=32); g.box((.03, .08, .05), (.29, .24, 0), mat="red", bevel=.008); done(g)
g = Group("cable_wraps")    # one layer of cable; the game shrinks it as line pays out
for i in range(22): g.torus(.115, .0125, (-.245 + .0233 * i, 0, 0), RY(90), "rubber", 40, 8, wear=.04)
done(g)
g = Group("sheave")
g.lathe([(.02, -.03), (.13, -.03), (.10, 0), (.13, .03), (.02, .03)], rot=RY(90), mat="brass", seg=40, chamfer=.004, closed=True)
done(g)
g = Group("hook")           # the travelling clamp Robbie hangs from; its foot is at the origin
g.cyl(.028, .16, (0, 0, .24), mat="steel", seg=20); g.lathe([(.0, .02), (.06, .02), (.085, .05), (.085, .14), (.05, .17), (0, .17)], mat="dark", seg=36, chamfer=.006)
g.bolt_ring(.068, 6, (0, 0, .02), (0, 0, -1), .010, "brass")
for s in (-1, 1): g.box((.03, .05, .12), (s * .055, 0, -.02), mat="steel", bevel=.008)
done(g)
g = Group("chain_link")
g.tube([(0.018 * math.cos(TAU * i / 16), 0, .018 * math.sin(TAU * i / 16) + (.016 if math.sin(TAU * i / 16) > 0 else -.016)) for i in range(17)], .0075, "steel", 8, wear=.3); done(g)
g = Group("pen_carriage")   # rides the gantry; the pen's tip is at the origin
g.box((.05, .07, .03), (0, 0, .055), mat="brass", bevel=.005); g.lathe([(0, 0), (.0022, .012), (.008, .032), (.008, .11), (.010, .115), (.010, .13), (0, .13)], mat="black", seg=20, chamfer=.001); g.torus(.009, .002, (0, 0, .072), mat="brass", seg=16, sides=6); done(g)
g = Group("pen_gantry")     # spans the table along Y
g.box((.030, .90, .012), (0, 0, .062), mat="brass", bevel=.004)
for s in (-1, 1): g.box((.07, .03, .045), (0, s * .43, .05), mat="dark", bevel=.006)
done(g)
g = Group("rack_bar")       # drops across the plates while he's away
for s in (-1, 1): g.box((.018, .86, .012), (s * .105, 0, .040), mat="red", bevel=.004)
g.box((.62, .03, .02), (0, .41, .040), mat="brass", bevel=.005); g.box((.62, .03, .02), (0, -.41, .040), mat="brass", bevel=.005); done(g)

# ------------------------------------------------------------------ pictures in metal
class Glyph:
    """Raised drawing on a face at height z. Units: half the plate's height = 1."""
    def __init__(self, g, s, z=0, mat="inlay", h=.0032, w=.155): self.g, self.s, self.z, self.mat, self.h, self.w = g, s, z, mat, h, w
    def P(self, x, y): return Vector((x * self.s, y * self.s, self.z))
    def line(self, *pts, w=None, mat=None):
        w = (w or self.w) * self.s
        for a, b in zip(pts, pts[1:]):
            p, q = self.P(*a), self.P(*b); d = q - p
            self.g.box((d.length + w * .9, w, self.h), (p + q) / 2, RZ(math.degrees(math.atan2(d.y, d.x))), mat or self.mat, .0009, .001, 9, 1)
    def arc(self, x, y, r, a0, a1, w=None, n=None, mat=None):
        n = n or max(4, int(abs(a1 - a0) / 18)); self.line(*[(x + r * math.cos(rad(a0 + (a1 - a0) * i / n)), y + r * math.sin(rad(a0 + (a1 - a0) * i / n))) for i in range(n + 1)], w=w, mat=mat)
    def dot(self, x, y, r, mat=None): self.g.lathe([(0, self.h * .6), (r * self.s * .8, self.h * .5), (r * self.s, -self.h * .5)], self.P(x, y), mat=mat or self.mat, seg=20, chamfer=.0006)
    def arrow(self, x0, y0, x1, y1, head=.30, w=None):
        d = Vector((x1 - x0, y1 - y0)).normalized(); n = Vector((-d.y, d.x)); self.line((x0, y0), (x1, y1), w=w)
        for s in (-1, 1): self.line((x1, y1), (x1 - d.x * head + n.x * head * s, y1 - d.y * head + n.y * head * s), w=w)
    def robbie(self, x, y, r=.24): self.arc(x, y, r, 0, 360, w=.10, n=16); self.dot(x + r * .30, y + r * .1, .06); self.dot(x - r * .35, y + r * .1, .06)
    def rock(self, x0, y0, x1, y1):
        self.line((x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0), w=.09); L = max(abs(x1 - x0), abs(y1 - y0)); m = int(L / .22)
        for i in range(1, m):
            t = i / m
            if abs(x1 - x0) >= abs(y1 - y0): x = x0 + (x1 - x0) * t; self.line((x - .07, y0), (x + .07, y1), w=.05)
            else: y = y0 + (y1 - y0) * t; self.line((x0, y - .07), (x1, y + .07), w=.05)
    def jaws(self, x, y, r=.34):
        self.arc(x, y, r, 35, 325, w=.10); a = [(x + r * math.cos(rad(35)), y + r * math.sin(rad(35))), (x - r * .05, y), (x + r * math.cos(rad(35)), y - r * math.sin(rad(35)))]
        self.line(*a, w=.08); self.dot(x - r * .1, y + r * .52, .055)
    def bulb(self, x, y, r=.30):
        self.arc(x, y + r * .25, r, -50, 230, w=.09); self.line((x - r * .42, y - r * .75), (x + r * .42, y - r * .75), w=.10); self.line((x - r * .30, y - r * 1.10), (x + r * .30, y - r * 1.10), w=.10)

def g_beacon(k): k.dot(.62, 0, .12); [k.arc(.62, 0, r, 118, 242, w=.08) for r in (.28, .46)]; k.arrow(-.95, 0, -.12, 0)
def g_light(k): k.dot(.62, 0, .15); [k.line((.62 + .24 * math.cos(TAU * i / 8), .24 * math.sin(TAU * i / 8)), (.62 + .38 * math.cos(TAU * i / 8), .38 * math.sin(TAU * i / 8)), w=.07) for i in range(8)]; k.arrow(-.95, 0, -.02, 0)
def g_open(k): k.rock(-.3, .55, .95, .85); k.rock(-.3, -.85, .95, -.55); k.arrow(-.95, 0, .85, 0)
def g_left(k): k.rock(-1.0, .50, 1.0, .85); k.arrow(-.85, -.05, .85, -.05); k.line((-.45, .15), (-.45, .42), w=.07); k.line((.25, .15), (.25, .42), w=.07)
def g_right(k): k.rock(-1.0, -.85, 1.0, -.50); k.arrow(-.85, .05, .85, .05); k.line((-.45, -.15), (-.45, -.42), w=.07); k.line((.25, -.15), (.25, -.42), w=.07)
def g_stop(k): k.line((0, .55), (0, -.62)); k.arc(0, .68, .13, 0, 360, w=.08, n=10); k.line((-.28, .32), (.28, .32)); k.arc(0, -.10, .55, 200, 340); k.line((-.52, -.29), (-.62, -.05), w=.09); k.line((.52, -.29), (.62, -.05), w=.09)
def g_keep(k): k.jaws(-.72, 0); k.robbie(.18, 0, .24); k.arrow(.50, 0, 1.02, 0, .22)
def g_lampoff(k): k.bulb(0, .05, .42); k.line((-.62, -.62), (.62, .66), w=.14, mat="signal")
def g_lampon(k): k.bulb(0, -.02, .34); [k.line((.52 * math.cos(rad(a)), .08 + .52 * math.sin(rad(a))), (.76 * math.cos(rad(a)), .08 + .76 * math.sin(rad(a))), w=.08) for a in (-10, 28, 62, 90, 118, 152, 190)]
def g_shoot(k): k.robbie(-.75, 0, .22); k.line((-.42, .0), (-.12, .22), (-.02, -.08), (.30, .12)); k.jaws(.72, 0, .30)
def c_near(k): k.jaws(0, 0, .30); [k.arc(0, 0, .72, a, a + 40, w=.07) for a in range(0, 360, 60)]
def c_ahead(k): k.robbie(-.55, 0, .24); k.line((-.2, 0), (.28, 0), w=.08); k.rock(.42, -.75, .78, .75)
def c_shut(k): [k.line((x, -.7), (x, .7), w=.11) for x in (-.6, -.2, .2, .6)]; k.line((-.85, .72), (.85, .72)); k.line((-.85, -.72), (.85, -.72))
def c_energy(k): k.line((-.8, -.38), (-.8, .38), (.7, .38), (.7, -.38), (-.8, -.38), w=.09); k.line((.86, -.14), (.86, .14), w=.13); k.line((-.58, -.16), (-.58, .16), w=.20, mat="signal")
def c_hit(k): k.robbie(0, 0, .34); k.line((-.1, .75), (.05, .42), (-.12, .22), (.06, .0), w=.10, mat="signal"); [k.line((.52 * math.cos(rad(a)), .52 * math.sin(rad(a))), (.78 * math.cos(rad(a)), .78 * math.sin(rad(a))), w=.08) for a in (20, 160, 200, 250, 290, 340)]
def c_stuck(k): k.robbie(0, 0, .24); k.rock(.42, -.6, .72, .6); k.rock(-.72, -.6, -.42, .6)
def c_beacon(k): k.dot(0, -.1, .13); [k.arc(0, -.1, r, 30, 150, w=.08) for r in (.32, .54, .76)]; k.line((0, -.24), (0, -.7), w=.09)

PW, PH = .150, .108
def plate(name, draw, cond):
    g = Group(name); m = "enamel_g" if cond else "enamel_k"
    if cond:
        g.box((PW * .96, PH * .96, .0085), mat="bronze", bevel=.0026, inset=.004, cut=9)
        for s in (-1, 1): g.cyl(.013, .0095, (s * (PW * .5 - .015), 0, 0), mat="bronze", seg=20, bevel=.001)
    else:
        g.box((PW * .96, PH * .96, .0085), mat="bronze", bevel=.0026, inset=.004, cut=9)
    for s in ((1, -1) if cond else (1,)):      # a condition has two faces: the other one is barred, and means "not"
        g.xf = Matrix.Identity(4) if s > 0 else Matrix.Rotation(math.pi, 4, 'Y')
        g.box((PW * .90, PH * .88, .0012), (0, 0, .0044), mat=m, bevel=.0003, inset=0, cut=9)
        draw(Glyph(g, PH * .455, .0058))
        if s < 0: Glyph(g, PH * .455, .0072, "signal").line((-1.28, -.86), (1.28, .86), w=.20)
        for x in (-1, 1):
            for y in (-1, 1): g.rivet((x * PW * .455, y * PH * .445, .0046), (0, 0, 1), .0032, "steel")
    done(g)
for n, f in dict(beacon=g_beacon, light=g_light, left=g_left, right=g_right, stop=g_stop, keep=g_keep, lampoff=g_lampoff, lampon=g_lampon, shoot=g_shoot, open=g_open).items(): plate("act_" + n, f, False)
for n, f in dict(near=c_near, ahead=c_ahead, shut=c_shut, energy=c_energy, hit=c_hit, stuck=c_stuck, seen=c_beacon).items(): plate("con_" + n, f, True)

# sector wheel: eight pictures round a disc; the one at the top is where the next Robbie goes
g = Group("sector_wheel"); g.lathe([(0, .0), (.33, .0), (.335, .006), (.335, .018), (.325, .024), (.10, .024), (.09, .030), (0, .030)], mat="enamel_g", seg=80, chamfer=.003)
g.torus(.330, .010, (0, 0, .018), mat="brass", seg=80)
def s_maze(k): k.line((-.7, .5), (.4, .5), (.4, 0), (-.4, 0), (-.4, -.5), (.7, -.5))
def s_jelly(k): k.arc(0, .1, .5, 0, 180); k.line((-.5, .1), (.5, .1)); [k.line((x, 0), (x + .1, -.35), (x - .06, -.7), w=.09) for x in (-.32, 0, .32)]
def s_eel(k): k.line(*[(-.8 + 1.6 * i / 14, .28 * math.sin(i * .9)) for i in range(15)], w=.17); k.dot(.86, .02, .16)
def s_jaws(k): k.jaws(0, 0, .62)
def s_bolt(k): k.line((.2, .75), (-.25, .05), (.15, .05), (-.2, -.75), w=.15)
def s_star(k): [k.dot(x, y, .10) for x, y in ((-.7, -.4), (-.35, -.05), (0, .15), (.35, .1), (.7, .45))]
def s_lock(k): k.line((-.45, -.6), (.45, -.6), (.45, .05), (-.45, .05), (-.45, -.6)); k.arc(0, .05, .32, 0, 180); k.dot(0, -.25, .1)
for i, f in enumerate((s_maze, s_jelly, s_bolt, s_eel, s_jaws, c_shut, s_star, s_lock)):
    a = 45 * i; g.xf = (RZ(-a) @ Matrix.Translation((0, .235, 0)).to_3x3()).to_4x4() if 0 else Matrix.Rotation(rad(-a), 4, 'Z') @ Matrix.Translation((0, .232, .025))
    g.ring(.078, .072, .004, mat="brass", seg=40, bevel=.001); f(Glyph(g, .056, .002))
g.xf = Matrix.Identity(4)
for i in range(8):
    a = rad(45 * i + 22.5); g.tube([(.33 * math.sin(a), .33 * math.cos(a), .01), (.40 * math.sin(a), .40 * math.cos(a), .02)], .012, "steel", 10); g.sphere(.026, (.41 * math.sin(a), .41 * math.cos(a), .02), mat="red", seg=16, wear=.5)
done(g)

# ------------------------------------------------------------------ what the cable brings back
def stub(g):
    g.tube([(0, 0, .62), (.004, 0, .30), (0, 0, 0)], .016, "rubber", 12, wear=.05); g.lathe([(.017, .55), (.026, .56), (.026, .64), (.017, .65)], mat="brass", seg=20, closed=True)
g = Group("end_bite"); stub(g)
for i in range(9):
    a = TAU * i / 9; r = .009; l = .02 + .05 * rng.random(); g.tube([(r * math.cos(a), r * math.sin(a), .01), (r * 1.4 * math.cos(a), r * 1.4 * math.sin(a), -l)], .0028, "copper", 6)
g.lathe([(0, -.05), (.010, -.02), (.016, .03), (0, .035)], (.03, 0, .09), RY(68), "porcelain", 14, .001); g.lathe([(0, -.04), (.008, -.015), (.013, .02), (0, .025)], (-.026, .006, .16), RY(-74), "porcelain", 14, .001); done(g)
g = Group("end_burn"); stub(g)
g.lathe([(0, -.05), (.018, -.045), (.028, -.01), (.024, .05), (.032, .09), (.021, .16), (.017, .2)], mat="char", seg=18, chamfer=.002)
for i in range(6): a = rng.uniform(0, TAU); g.sphere(rng.uniform(.006, .013), (.024 * math.cos(a), .024 * math.sin(a), rng.uniform(-.03, .22)), (1, 1, 1.7), mat="slime", seg=10)
g.sphere(.012, (0, 0, -.065), (1, 1, 2.0), mat="slime", seg=12); done(g)
g = Group("end_crush"); stub(g); g.box((.085, .006, .15), (0, 0, -.06), RZ(20), "copper", .002, .004, .03); g.box((.10, .012, .05), (0, 0, .02), RZ(20), "rubber", .004); done(g)
g = Group("end_fray"); stub(g)
for i in range(26):
    a = rng.uniform(0, TAU); r = rng.uniform(.002, .012); s = rng.uniform(.02, .10); p = Vector((r * math.cos(a), r * math.sin(a), .02))
    g.tube([p, p + Vector((math.cos(a) * s * .25, math.sin(a) * s * .25, -.05)), p + Vector((math.cos(a + .5) * s, math.sin(a + .5) * s, -.08 - rng.uniform(0, .07)))], .0022, "steel" if i % 2 else "copper", 5, .03)
g.box((.05, .035, .04), (.03, .0, .14), (.4, .6, .2), "stone", .008, .004); done(g)

# ------------------------------------------------------------------ things people left
g = Group("mug"); g.lathe([(.0, .006), (.034, .006), (.038, .012), (.038, .088), (.041, .092), (.043, .092), (.042, .086), (.042, .006), (.038, 0), (0, 0)], mat="porcelain", seg=36, chamfer=.001)
g.tube([(.040, 0, .075), (.068, 0, .070), (.070, 0, .035), (.040, 0, .024)], .0055, "porcelain", 8, .02); g.lathe([(0, .062), (.0375, .062)], mat="coffee", seg=28, chamfer=0); done(g)
g = Group("wrench"); g.box((.20, .022, .009), mat="steel", bevel=.003); g.ring(.024, .013, .011, (.11, 0, 0), mat="steel", seg=20, bevel=.002); g.ring(.027, .015, .011, (-.112, 0, 0), mat="steel", seg=20, bevel=.002, arc=rad(290)); done(g)
g = Group("boots")
for s in (-1, 1):
    g.xf = Matrix.Translation((s * .065, 0, 0)) @ Matrix.Rotation(rad(s * -7), 4, 'Z')
    g.box((.088, .27, .026), (0, -.03, .013), mat="rubber", bevel=.010); g.sphere(.047, (0, -.10, .052), (.92, 1.25, .92), mat="leather", seg=20); g.sphere(.048, (0, .035, .062), (.86, 1.15, 1.0), mat="leather", seg=20)
    g.lathe([(.043, .05), (.042, .12), (.047, .20), (.050, .235), (.046, .237), (.040, .20), (.036, .06)], (0, .045, 0), mat="leather", seg=24, chamfer=.002)
g.xf = Matrix.Identity(4); done(g)
g = Group("oilskin")        # a coat on its hook: folds from a sum of sines, hung from the origin
def coat(u, v):
    a = u * TAU; top = .085 + .13 * min(1, v * 5) ** .8 + .05 * v; f = 1 + (.10 * math.sin(a * 5 + 1) + .07 * math.sin(a * 9 + v * 3)) * min(1, v * 2)
    return Vector((top * math.cos(a) * f * 1.05, top * .46 * math.sin(a) * f, .02 - v * .95 - .02 * math.sin(a * 3)))
g.grid(coat, 72, 24, "oilskin", flip=True)
for s in (-1, 1): g.tube([(s * .15, 0, -.12), (s * .235, -.02, -.30), (s * .245, -.05, -.56), (s * .235, -.07, -.66)], .052, "oilskin", 16, .1)
g.tube([(0, .03, .06), (0, -.0, .03), (.0, .05, .0)], .006, "leather", 6); done(g)
g = Group("cap"); g.lathe([(.098, 0), (.104, .012), (.100, .04), (.112, .062), (.118, .075), (.085, .088), (0, .092)], mat="fabric", seg=40, chamfer=.003); g.lathe([(.098, 0), (.17, -.026), (.172, -.022), (.100, .008)], mat="leather", seg=24, arc=rad(150), rot=RZ(-165), chamfer=.001); done(g)
g = Group("mattress")
g.grid(lambda u, v: Vector((-.36 + .72 * u, -.92 + 1.84 * v, .085 + .012 * math.sin(u * 21) * math.sin(v * 50) - .020 * math.exp(-((u - .5) ** 2 * 9 + (v - .45) ** 2 * 5)))), 30, 60, "linen")
g.box((.72, 1.84, .075), (0, 0, .04), mat="linen", bevel=.02); done(g)
g = Group("blanket")        # thrown back by someone who got up in a hurry
def bl(u, v):
    x, y = -.45 + .9 * u, -.05 - .9 * v; f = .022 * math.sin(u * 13 + 4 * v) + .018 * math.sin(v * 17 - u * 6) + .05 * math.exp(-((v - .06) / .07) ** 2)
    e = max(0, abs(x) - .36); return Vector((x + .02 * math.sin(v * 9), y, .125 + f - e * 2.6 - .15 * e))
g.grid(bl, 60, 60, "fabric", toward=(0, -.4, 9)); done(g)
g = Group("pillow"); g.sphere(.2, scale=(1.35, .85, .34), mat="linen", seg=36, wear=0); done(g)
g = Group("photo"); g.box((.10, .13, .012), mat="wood", bevel=.003); done(g)
g = Group("phones")         # the listener's headphones, hung by the band from the origin
g.tube([(.085 * math.sin(rad(a)), 0, -.085 + .085 * math.cos(rad(a))) for a in range(-100, 101, 10)], .006, "steel", 8, wear=.4)
for s in (-1, 1): g.lathe([(0, -.022), (.030, -.022), (.036, -.01), (.036, .008), (.028, .022), (.012, .024), (0, .024)], (s * .080, 0, -.115), RY(s * -90), "black", 28, .003); g.torus(.028, .010, (s * .062, 0, -.115), RY(90), "leather", 28, 8)
done(g)
g = Group("carrier"); g.lathe([(0, -.13), (.050, -.13), (.058, -.12), (.058, -.10), (.050, -.095), (.050, .095), (.058, .10), (.058, .12), (.050, .13), (0, .13)], mat="brass", seg=32, chamfer=.003); g.ring(.062, .050, .012, (0, 0, .11), mat="leather", seg=32); g.ring(.062, .050, .012, (0, 0, -.11), mat="leather", seg=32); done(g)
# little lead creatures to stand on the chart: guesses you can hold
def tok(n, f):
    g = Group("tok_" + n); g.lathe([(0, 0), (.021, 0), (.023, .003), (.023, .008), (.018, .012), (0, .012)], mat="brass", seg=28, chamfer=.001); f(g); done(g)
def t_jelly(g):
    g.lathe([(0, .052), (.012, .049), (.019, .038), (.018, .032), (0, .034)], mat="bronze", seg=24, chamfer=.001); [g.tube([(.010 * math.cos(a), .010 * math.sin(a), .034), (.013 * math.cos(a), .013 * math.sin(a), .022), (.009 * math.cos(a), .009 * math.sin(a), .011)], .0022, "bronze", 6) for a in [TAU * i / 6 for i in range(6)]]
def t_eel(g): g.tube([(.013 * math.sin(i * .8), .009 * math.cos(i * .8), .012 + .0045 * i) for i in range(11)], .0055, "bronze", 8); g.sphere(.008, (.013, -.004, .062), (1.5, 1, .9), mat="bronze", seg=12)
def t_jaws(g):
    g.sphere(.017, (0, 0, .026), (1, .9, .8), mat="bronze", seg=18)
    for i in range(7): a = rad(-60 + 20 * i); g.lathe([(0, .014), (.003, 0)], (.016 * math.sin(a), -.016 * math.cos(a), .028), RX(24), "porcelain", 6, 0)
def t_rock(g): [g.box((.018 + .008 * rng.random(), .017, .022 + .012 * rng.random()), (rng.uniform(-.007, .007), rng.uniform(-.006, .006), .022 + .008 * i), (rng.random(), rng.random(), rng.random()), "stone", .004, .002) for i in range(3)]
for n, f in dict(jelly=t_jelly, eel=t_eel, jaws=t_jaws, rock=t_rock).items(): tok(n, f)

# ------------------------------------------------------------------ Robbie. Origin: the eye of his lifting ring
g = Group("robbie"); C = Vector((0, 0, -.46)); RR = .30
g.sphere(RR, C, mat="brass", seg=72, wear=.12)
g.lathe([(RR + .006, -.055), (RR + .016, -.05), (RR + .016, .05), (RR + .006, .055)], C + Vector((0, 0, .0)), mat="bronze", seg=96, chamfer=.004)      # belly band
g.bolt_ring(RR + .014, 1, C)
for i in range(28):
    a = TAU * i / 28
    if abs(math.sin(a) + 1) < .22: continue
    g.rivet(C + Vector(((RR + .015) * math.cos(a), (RR + .015) * math.sin(a), 0)), (math.cos(a), math.sin(a), 0), .010, "brass")
for m in (45, 135, 225, 315):      # meridian straps
    a = rad(m); g.sweep([(-.018, 0), (.018, 0), (.018, .008), (-.018, .008)], [C + Vector((RR * math.sin(rad(t)) * math.cos(a), RR * math.sin(rad(t)) * math.sin(a), RR * math.cos(rad(t)))) for t in range(18, 163, 6)], "bronze", normal_hint=lambda p: p - C)
    for t in range(28, 155, 14):
        n = Vector((math.sin(rad(t)) * math.cos(a), math.sin(rad(t)) * math.sin(a), math.cos(rad(t)))); g.rivet(C + n * (RR + .008), n, .006, "brass")
pf = C + Vector((0, -.245, .035)); pr = RX(90 - 6)
_ax = pr @ Vector((0, 0, 1))          # cut the hull open behind the porthole
bmesh.ops.delete(g.bm, geom=[f for f in g.bm.faces if (f.calc_center_median() - pf).dot(_ax) > -.09 and ((f.calc_center_median() - pf) - _ax * (f.calc_center_median() - pf).dot(_ax)).length < .172], context='FACES')
g.lathe([(.205, -.07), (.222, -.04), (.222, .012), (.205, .032), (.178, .036), (.168, .020), (.168, -.02)], pf, pr, "bronze", 72, .006)        # the big porthole
g.torus(.170, .009, pf + pr @ Vector((0, 0, .018)), pr, "rubber", 64)
g.bolt_ring(.196, 12, pf + pr @ Vector((0, 0, .032)), pr @ Vector((0, 0, 1)), .011, "brass")
hl = C + Vector((0, -.275, -.215)); hr = RX(90 + 28)
g.lathe([(0, -.07), (.045, -.07), (.062, -.04), (.070, .02), (.072, .035), (.062, .040), (.056, .028), (.030, -.02), (0, -.03)], hl, hr, "brass", 40, .003); g.tube([C + Vector((0, -.18, -.22)), hl + hr @ Vector((0, 0, -.06))], .018, "bronze", 10)      # headlamp
for s in (-1, 1):                                  # the two screws in their shrouds
    c = C + Vector((s * .425, .04, -.02)); g.tube([C + Vector((s * .28, .02, 0)), c], .030, "bronze", 14); g.lathe([(0, -.075), (.038, -.06), (.050, -.02), (.050, .05), (.030, .085), (0, .095)], c, RX(90), "bronze", 28, .004)
    g.lathe([(.112, -.05), (.122, -.045), (.126, .0), (.120, .05), (.112, .052), (.108, 0)], c, RX(90), "brass", 48, .003, closed=True)
    for i in range(3): a = TAU * i / 3 + .5; g.tube([c + Vector((.045 * math.cos(a), .03, .045 * math.sin(a))), c + Vector((.112 * math.cos(a), .03, .112 * math.sin(a)))], .006, "bronze", 8)
g.lathe([(.12, .255), (.125, .275), (.120, .305), (.105, .312), (.085, .315), (.060, .335), (.030, .345), (.0, .345)], C, mat="bronze", seg=48, chamfer=.005)      # hatch and lifting eye
g.bolt_ring(.106, 8, C + Vector((0, 0, .311)), (0, 0, 1), .009, "brass"); g.torus(.042, .012, (0, 0, -.060), RX(90), "steel", 32, 12); g.cyl(.022, .04, (0, 0, -.115), mat="steel", seg=20)
g.tube([C + Vector((.075, .06, .30)), C + Vector((.10, .07, .44))], .004, "steel", 8); g.sphere(.013, C + Vector((.10, .07, .45)), mat="red", seg=14)
for s in (-1, 1): g.tube([C + Vector((s * .10, .05, -.285)), C + Vector((s * .15, .02, -.36)), C + Vector((s * .15, -.16, -.37)), C + Vector((s * .15, .17, -.37))][0:2] + [C + Vector((s * .15, -.17, -.372))], .012, "steel", 10, .03)
for s in (-1, 1): g.tube([C + Vector((s * .15, -.19, -.372)), C + Vector((s * .15, .19, -.372))], .013, "steel", 10)
done(g)
g = Group("robbie_face"); pf2 = pf + pr @ Vector((0, 0, .010)); g.xf = Matrix.Translation(pf2) @ pr.to_4x4()        # the dark screen behind the glass, slightly domed; its uv is its own x, y
g.grid(lambda u, v: Vector((.168 * v * math.cos(TAU * u), .168 * v * math.sin(TAU * u), .012 * (1 - v * v))), 48, 8, "face", toward=(0, 0, 9)); done(g)
g = Group("robbie_lamp"); g.xf = Matrix.Translation(hl + hr @ Vector((0, 0, .032))) @ hr.to_4x4(); g.lathe([(0, .008), (.03, .006), (.057, 0)], mat="emit_lamp", seg=32, chamfer=0); done(g)
g = Group("screw")
for i in range(4):
    a = 90 * i; g.grid(lambda u, v: RY(a) @ (Vector((.018 + .080 * u, 0, 0)) + RX(0) @ Vector((0, (v - .5) * .035, (v - .5) * (.05 + .02 * math.sin(u * 3))))), 6, 4, "bronze", flip=False); g.grid(lambda u, v: RY(a) @ (Vector((.018 + .080 * u, .001, 0)) + Vector((0, (v - .5) * .035, (v - .5) * (.05 + .02 * math.sin(u * 3))))), 6, 4, "bronze", flip=True)
g.lathe([(0, -.03), (.02, -.02), (.02, .03), (0, .035)], rot=RX(90), mat="brass", seg=20); done(g)
g = Group("underlay"); 
for r0, r1, z in ((2.03, 5.4, -.012), (1.9, 2.8, -.56)): g.grid(lambda u, v: Vector(((r0 + (r1 - r0) * v) * math.cos(TAU * u), (r0 + (r1 - r0) * v) * math.sin(TAU * u), z)), 64, 4, "dark", toward=(0, 0, 99))
done(g)
g = Group("bulb"); g.sphere(.036, scale=(1, 1, 1.25), mat="emit", seg=20); done(g)
g = Group("soul"); g.sphere(.019, scale=(1, 1, .8), mat="emit", seg=14); done(g)

kit.bake_colors([o for o in objs], rays=20, reach=.10, occluders=None) if 0 else None
for o in objs:                 # each part shades only itself
    kit.bake_colors([o], rays=18, reach=.16 if o.name.startswith(("robbie", "flywheel", "drum", "oilskin")) else .035)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]), compress=True)
print("parts", len(objs), "tris", sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons))
