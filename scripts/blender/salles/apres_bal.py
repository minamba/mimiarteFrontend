"""Après le bal : hôtel de bord de mer, enduit rose, marbre et vitraux (plan d'origine : apres-le-bal.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("apres-le-bal/apres-le-bal.glb")
H, W, N, E = 4.27, -9.5, 7.0, 9.45

scanned("Parquet", "herringbone_parquet", (2.6, 2.6), (.60, .405, .255), 1.2, rough=.3, strength=.5)
veined = [toned(read(texture_file("marble_01")), (.90, .875, .845), .8)]
compose("T_marbre_sol", veined, slabs(3.6, 3.6, .6, (.6, .6)), (3.6, 3.6), (2048, 2048), 2.4, .003, (.55, .52, .48), .05)
material("Marbre sol", OUT/"T_marbre_sol.jpg", (3.6, 3.6), rough=.14)
scanned("Marbre", "marble_01", (2.2, 2.2), (.90, .87, .83), .9, rough=.25, normal=False)
scanned("Rose", "beige_wall_001", (4.2, 4.2), (.865, .69, .655), 1.7, strength=1, patina=.06)
scanned("Lie de vin", "beige_wall_001", (4.2, 4.2), (.47, .255, .315), 1.7, strength=1, patina=.08)
scanned("Staff", "beige_wall_001", (4.2, 4.2), (.91, .87, .815), .8, strength=.4)
material("Boiserie", color=(.78, .74, .67), rough=.4)
scanned("Velours", "velour_velvet", (.9, .9), (.43, .065, .105), 1, strength=.6)
scanned("Nappe", "rough_linen", (.7, .7), (.90, .875, .835), 1, strength=.7)
scanned("Tapis", "dirty_carpet", (1.4, 1.4), (.44, .13, .13), .8, strength=1)
material("Laiton", color=(.50, .35, .15), rough=.35)
material("Flamme", emit=(1, .72, .38), power=14)
material("Lentille", emit=(1, .84, .62), power=8)
COLORS = [stained("Vitrail ambre", (1, .60, .10), 1.9), stained("Vitrail rubis", (.90, .07, .13), 1.7),
          stained("Vitrail vert", (.22, .72, .34), 1.6), stained("Vitrail rose", (1, .42, .50), 2.0)]
glass()

floor("Parquet_ouest", W, -N, -3.2, N, 0, "Parquet")
floor("Marbre_hall", -3.2, -N, 3.2, N, 0, "Marbre sol")
floor("Parquet_est", 3.2, -N, E, N, 0, "Parquet")
floor("Plafond", W, -N, E, N, H, "Staff", "PLAFOND", down=True)

def moulding(a, b, holes=()):
    """Plinthe de marbre et corniche, le long du mur a->b (pièce à droite) ; holes = portions sans plinthe."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    d = (b-a).normalized()
    inward = Vector((d.y, -d.x, 0))
    length = (b-a).length
    def bar(s0, s1, depth, z0, z1, mat, group, skip=""):
        p = [a+d*s0, a+d*s1, a+d*s0+inward*depth, a+d*s1+inward*depth]
        box("Moulure", (min(v.x for v in p), min(v.y for v in p), z0), (max(v.x for v in p), max(v.y for v in p), z1), mat, group, skip)
    cuts, s = [], 0
    for h0, h1 in sorted(holes):
        if h0 > s:
            cuts.append((s, h0))
        s = h1
    if s < length:
        cuts.append((s, length))
    for s0, s1 in cuts:
        bar(s0, s1, .035, 0, .26, "Marbre", "MARBRE", "B")
        bar(s0, s1, .048, .26, .29, "Marbre", "MARBRE")
    for depth, z0, z1 in ((.05, H-.34, H-.30), (.03, H-.30, H-.20), (.09, H-.20, H-.13), (.16, H-.13, H-.06), (.21, H-.06, H)):
        bar(0, length, depth, z0, z1, "Staff", "MARBRE", "T")

SILL, TOP = .02, 4.0
def window(axis, line, c, width, out):
    """Porte-fenêtre : tableau, deux vantaux à petits bois, imposte de vitraux. out = ±1, vers l'extérieur."""
    def put(name, s0, s1, d0, d1, z0, z1, mat="Boiserie", group="BOIS"):
        d = sorted((line+out*d0, line+out*d1))
        lo, hi = ((d[0], s0, z0), (d[1], s1, z1)) if axis == "y" else ((s0, d[0], z0), (s1, d[1], z1))
        box(name, lo, hi, mat, group)
    a, b = c-width/2, c+width/2
    for s0, s1, z0, z1 in ((a-.13, a, 0, TOP+.13), (b, b+.13, 0, TOP+.13), (a, b, TOP, TOP+.13)):
        put("Chambranle", s0, s1, -.05, .32, z0, z1, "Marbre", "MARBRE")
    put("Seuil", a, b, 0, .32, 0, SILL, "Marbre", "MARBRE")
    for s in (a, c-.045, b-.05):
        put("Montant", s, s+(.09 if s == c-.045 else .05), .12, .18, SILL, TOP)
    for z0, z1 in ((SILL, .5), (3.18, 3.28), (TOP-.05, TOP)):
        put("Traverse", a, b, .12, .18, z0, z1)
    for z0 in (1.16, 1.84, 2.52):
        put("Petit_bois", a, b, .135, .165, z0, z0+.03)
    for s in ((a+c)/2, (c+b)/2):
        put("Petit_bois", s-.014, s+.014, .135, .165, .5, 3.18)
    def leaf(name, s0, s1, z0, z1, mat, group):
        d = line+out*.15
        v = [(d, s0, z0), (d, s1, z0), (d, s1, z1), (d, s0, z1)] if axis == "y" else [(s0, d, z0), (s1, d, z0), (s1, d, z1), (s0, d, z1)]
        add(name, v, [(0, 1, 2, 3)], mat, group)
    leaf("Vitre", a, b, .5, 3.18, "Verre", "")
    count = round(width/.33)
    for i in range(count):
        for j in range(2):
            s0, z0 = a+.05+(width-.1)*i/count, 3.28+.335*j
            leaf("Vitrail", s0+.008, s0+(width-.1)/count-.008, z0+.008, z0+.327, COLORS[(i*3+j*2+rng.randrange(2)) % 4], "LUEUR")
            put("Plomb", s0-.008, s0+.008, .14, .16, z0, z0+.335)
    put("Plomb", a, b, .14, .16, 3.607, 3.623)

west = [-5.25, -1.75, 1.75, 5.25]
wall("Ouest", (W, -N), (W, N), 0, H, "Rose", holes=[(c-.95+N, c+.95+N, 0, TOP)for c in west])
for c in west:
    window("y", W, c, 1.9, -1)
south = [-2.15, 2.15]
wall("Sud", (-3.2, -N), (W, -N), 0, H, "Rose")
wall("Sud_hall", (3.2, -N), (-3.2, -N), 0, H, "Rose", holes=[(3.2-c-.55, 3.2-c+.55, 0, TOP) for c in south])
for c in south:
    window("x", -N, c, 1.1, -1)
wall("Sud_salon", (E, -N), (3.2, -N), 0, H, "Lie de vin")
wall("Nord_ouest", (W, N), (-3.2, N), 0, H, "Rose")
wall("Nord_hall", (-3.2, N), (3.2, N), 0, H, "Rose")
wall("Nord_salon", (3.2, N), (E, N), 0, H, "Lie de vin")
east = [-5.2, -2.1]
wall("Est", (E, N), (E, -N), 0, H, "Lie de vin", holes=[(N-c-.8, N-c+.8, 0, TOP) for c in east])
for c in east:
    window("y", E, c, 1.6, 1)
for x, left, right in ((-3.2, "Rose", "Rose"), (3.2, "Rose", "Lie de vin")):
    door = [(7.0, 9.2, 0, 3.28)]
    wall("Cloison_o", (x-.12, N), (x-.12, -N), 0, H, left, holes=[(4.8, 7.0, 0, 3.28)])
    wall("Cloison_e", (x+.12, -N), (x+.12, N), 0, H, right, holes=door)
    for lo, hi in (((x-.17, -.16, 0), (x+.17, .03, 3.28)), ((x-.17, 2.17, 0), (x+.17, 2.36, 3.28)),
                   ((x-.17, -.16, 3.25), (x+.17, 2.36, 3.45)), ((x-.22, -.22, 3.45), (x+.22, 2.42, 3.52))):
        box("Encadrement", lo, hi, "Marbre", "MARBRE")
    moulding((x-.12, N), (x-.12, -N), [(4.6, 7.2)])
    moulding((x+.12, -N), (x+.12, N), [(6.8, 9.4)])
gaps = lambda cs, half, f: [(f(c)-half-.13, f(c)+half+.13) for c in cs]                       # noqa: E731
moulding((W, -N), (W, N), gaps(west, .95, lambda c: c+N))
moulding((W, N), (-3.32, N)); moulding((-3.08, N), (3.08, N)); moulding((3.32, N), (E, N))    # noqa: E702
moulding((-3.32, -N), (W, -N)); moulding((3.08, -N), (-3.08, -N), sorted(gaps(south, .55, lambda c: 3.08-c)))   # noqa: E702
moulding((E, -N), (3.32, -N)); moulding((E, N), (E, -N), sorted(gaps(east, .8, lambda c: N-c)))                 # noqa: E702

def curtain(x, y0, y1, seed, side=1):
    """Rideau de velours plissé, du bandeau au sol."""
    r = random.Random(seed)
    phase, folds = r.random()*6, 7
    nx, nz = 70, 14
    verts = []
    for j in range(nz+1):
        t = j/nz
        pinch = 1-.42*math.exp(-((t-.36)/.13)**2)
        for i in range(nx+1):
            s = i/nx
            y = y0+(y1-y0)*(s*pinch if side > 0 else 1-(1-s)*pinch)
            verts.append((x+.055*math.sin(s*folds*math.tau+phase)*(.55+.45*pinch)+.012*math.sin(t*5+s*9), y, .02+t*3.98))
    faces = [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(nz) for i in range(nx)]
    obj = add("Rideau", verts, faces, "Velours", "TISSU")
    for p in obj.data.polygons:
        p.use_smooth = True
for i, c in enumerate(east):
    curtain(E-.14, c-1.15, c-.55, i*2, 1)
    curtain(E-.14, c+.55, c+1.15, i*2+1, -1)
    tube("Tringle", (E-.14, c-1.3, 4.04), (E-.14, c+1.3, 4.04), .018, "Laiton", "BOIS")

# Banquet : nappe de lin qui tombe en plis, verres, chandeliers, chaises.
x0, x1, y0, y1, z = -6.82, -5.28, -3.2, 1.6, .78
steps = []
for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
    k = max(8, round(math.dist(a, b)/.045))
    steps += [(a[0]+(b[0]-a[0])*i/k, a[1]+(b[1]-a[1])*i/k) for i in range(k)]
cx, cy, count = (x0+x1)/2, (y0+y1)/2, len(steps)
verts = [(px, py, z) for px, py in steps]
for level, drop in ((.35, .14), (1, .46)):
    for i, (px, py) in enumerate(steps):
        fold = .035*level*(1+math.sin(i*.55+1.3*math.sin(i*.11)))
        verts.append((px+math.copysign(fold, px-cx)*(abs(px-cx) > .75), py+math.copysign(fold, py-cy)*(abs(py-cy) > 2.35), z-drop-.02*math.sin(i*.2)))
faces = [tuple(range(count))]
for r0 in (0, count):
    faces += [(r0+(i+1) % count, r0+i, r0+count+i, r0+count+(i+1) % count) for i in range(count)]
add("Nappe", verts, faces, "Nappe", "TISSU")
for px in (x0+.15, x1-.22):
    for py in (y0+.2, y1-.27):
        box("Pied_table", (px, py, 0), (px+.07, py+.07, .6), "Boiserie", "BOIS", "B")
for i, py in enumerate((-2.4, -.8, .8)):
    for px, turn in ((-7.25, 90), (-4.85, -90)):
        model("dining_chair_02", (px, py+rng.uniform(-.05, .05), 0), math.radians(turn+rng.uniform(-9, 9)), 1, ratio=.28, tint=(.36, .09, .10))
model("brass_candleholders", (-6.05, -.8, z), 0, 1, ratio=.35)
model("ceramic_vase_01", (-6.05, .75, z), 0, 1)
# Lustres
for x, y in ((-6.1, -.8), (0, 1.1), (6.3, .6)):
    obj = model("Chandelier_01", (x, y, 0), 0, 1, ratio=.35, solid=False)
    top = max(v.co.z for v in obj.data.vertices)
    obj.data.transform(Matrix.Translation((0, 0, H-top)))
    light("POINT", "Lustre", (x, y, H-1.05), None, 95, (1, .74, .46), shadow_soft_size=.25)
# Salon de musique
box("Tapis", (4.6, -2.2, 0), (8.3, 2.6, .012), "Tapis", "TISSU", "B")
model("Sofa_01", (8.75, 1.0, 0), math.radians(-90), 1, ratio=.5, tint=(.36, .05, .085))
model("ArmChair_01", (5.0, -1.3, .012), math.radians(60), 1, ratio=.5, tint=(.36, .05, .085))
model("ArmChair_01", (5.0, 1.9, .012), math.radians(118), 1, ratio=.5, tint=(.36, .05, .085))
model("round_wooden_table_01", (6.6, .2, .012), 0, .9)
# Hall : deux banquettes sous les fenêtres
for x in (-2.15, 2.15):
    box("Banquette", (x-.5, 5.9, .36), (x+.5, 6.4, .5), "Velours", "TISSU", "")
    for px in (x-.46, x+.41):
        for py in (5.94, 6.31):
            box("Banquette_pied", (px, py, 0), (px+.05, py+.05, .36), "Laiton", "BOIS", "BT")
fill(3.8, -6.5, 8.9, 6.5, H-.25, 260, (1, .86, .72))
fill(-2.8, -6.5, 2.8, 6.5, H-.25, 90, (1, .92, .84))
picture_lights(H-.3, 1.5, 170, (1, .84, .6), 58)

sky("simons_town_rocks", turn=-125, power=2.8, limit=2, tint=(1, .97, .94), see=.5)
sun(248, 25, 15, (1, .76, .50), .6)
camera("CAM_BAL", (-4.2, -6.2, 1.62), (-7.6, 4, 1.5), 64)
camera("CAM_HALL", (2.4, 5.6, 1.62), (-2.6, -4, 1.6), 64)
camera("CAM_SALON", (3.9, -6.3, 1.62), (8, 3, 1.5), 64)
camera("CAM_FENETRES", (-3.8, 5.4, 1.62), (-9.5, -1, 1.7), 64)
finish(["CAM_BAL", "CAM_HALL", "CAM_SALON", "CAM_FENETRES"],
       {"SOL": 4096, "PLAFOND": 2048, "MUR": 4096, "MARBRE": 2048, "BOIS": 2048, "TISSU": 2048, "OBJETS": 2048, "LUEUR": 256},
       {"Parquet": 1.0, "Marbre sol": 1.5})
