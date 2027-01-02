"""L'heure blanche : maison de chaux, canisse et oculus (plan et architecture d'origine : heure-blanche.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("heure-blanche/heure-blanche.glb", ("ARCH_", "Canisse", "Coussin"))
scanned("Chaux", "white_plaster_02", (3.4, 3.4), (.945, .925, .895), .5, strength=1, patina=.03)
stone = [toned(read(texture_file("marble_01")), (.865, .80, .70), .3), toned(read(texture_file("beige_wall_001")), (.855, .785, .685), 1.3)]
compose("T_calcaire", stone, slabs(4.8, 4.8, .6, (.6, .9, 1.2)), (4.8, 4.8), (2560, 2560), 2.2, .007, (.68, .61, .52), .05)
material("Calcaire", OUT/"T_calcaire.jpg", (4.8, 4.8), rough=.45)
scanned("Roseau", "oak_veneer_01", (.5, .5), (.82, .69, .50), 1.6, rough=.8, grain=True)
scanned("Lin", "rough_linen", (.5, .5), (.72, .65, .55), 1.1, strength=1)

# Les murs d'origine sont des blocs aux bords arrondis simplement accolés : refaits d'un seul tenant, mêmes cotes.
# On garde la voûte à oculus et les banquettes.
for o in pieces(adopt("ARCH_", "Chaux", "MUR", 40)):
    lo, hi = extent(o)
    if hi[2] > 4.5:
        vault = o
    elif not (.4 < hi[2] < .5):
        bpy.data.objects.remove(o, do_unlink=True)
center = lambda c: math.hypot(c.x-OCULUS[0], c.y-OCULUS[1])             # noqa: E731
import bmesh                                             # noqa: E402
bm = bmesh.new()
bm.from_mesh(vault.data)
rim = [f.calc_center_median() for f in bm.faces if abs(f.normal.z) < .2 and abs(f.calc_center_median().x+6) < 2.2 and abs(f.calc_center_median().y) < 4.5]
OCULUS = (sum(c.x for c in rim)/len(rim), sum(c.y for c in rim)/len(rim))
bm.free()
print("OCULUS", OCULUS, len(rim), max(center(c) for c in rim), flush=True)
shaft = vault.copy()
shaft.data = vault.data.copy()
scene.collection.objects.link(shaft)
inside = lambda c, n: abs(n.z) < .2 and center(c) < 1.2             # noqa: E731
carve(vault, lambda c, n: n.z > -.05 or inside(c, n))
carve(shaft, lambda c, n: not inside(c, n))
vault["lm"] = "VOUTE"
clip(vault, -8.84, -4.96, -3.19, 4.96)

WEST, EAST, END, TOP, SPRING = -8.84, 8.84, 4.96, 4.0, 1.88
def arched(name, at, lo, hi, openings, side, top=TOP, across="x"):
    """Mur percé d'arcs en plein cintre, une seule face. at : sa position ; side : sens vers lequel il regarde."""
    line = [(lo, 0)]
    for a, b in openings:
        r, m = (b-a)/2, (a+b)/2
        line += [(a, 0)]+[(m-r*math.cos(math.pi*i/40), SPRING+r*math.sin(math.pi*i/40)) for i in range(41)]+[(b, 0)]
    line += [(hi, 0), (hi, top), (lo, top)]
    points = [(at, u, v) if across == "x" else (u, at, v) for u, v in line]
    face = tuple(range(len(points)))
    return add(name, points, [face if (side > 0) == (across == "x") else face[::-1]], "Chaux", "MUR")
def reveal(at0, at1, a, b, across="x"):
    """Tableau et intrados d'un arc, entre les deux faces du mur."""
    r, m = (b-a)/2, (a+b)/2
    line = [(a, 0)]+[(m-r*math.cos(math.pi*i/40), SPRING+r*math.sin(math.pi*i/40)) for i in range(41)]+[(b, 0)]
    points = [(t, u, v) if across == "x" else (u, t, v) for t in (at0, at1) for u, v in line]
    k = len(line)
    faces = [(i, i+1, k+i+1, k+i) if across == "x" else (i, k+i, k+i+1, i+1) for i in range(k-1)]
    obj = add("Intrados", points, faces, "Chaux", "MUR")
    for poly in obj.data.polygons:
        poly.use_smooth = True
for x, holes in ((-3, [(-1.15, 1.15)]), (3, [(-4.3, -2.1), (-1.1, 1.1), (2.1, 4.3)])):
    arched("Refend", x-.19, -END, END, holes, -1)
    arched("Refend", x+.19, -END, END, holes, 1)
    for a, b in holes:
        reveal(x-.19, x+.19, a, b)
    floor("Arase", x-.19, -END, x+.19, END, TOP, "Chaux", "MUR")
DOOR = [(-.885, .885)]
arched("Ouest", WEST, -END, END, [], 1)
arched("Est", EAST, -END, END, [], -1)
for x0, x1, top, holes in ((WEST, -3.19, 4.95, []), (-2.81, 2.81, TOP, DOOR), (3.19, EAST, TOP, [])):
    arched("Sud", -END, x0, x1, holes, 1, top, "y")
    arched("Nord", END, x0, x1, [], -1, top, "y")
reveal(-END-.28, -END, *DOOR[0], across="y")
floor("Plafond_est", 2.95, -5.15, 9.05, 5.15, 3.97, "Chaux", "MUR", down=True)
for o in scene.objects:
    if o.type == "MESH" and not o.hide_render:
        print("MAILLE", o.name, len(o.data.polygons), flush=True)
around(floor("Dallage", -8.84, -4.96, 8.84, 4.96, 0, "Calcaire"))
floor("Terrain", -60, -60, 60, 60, -.01, "Calcaire", "TERRAIN")      # sinon le ciel éclaire le pied des murs par en dessous
adopt("Canisse", "Roseau", "BOIS", 0)
adopt("Coussin", "Lin", "OBJETS", 60)
model("ceramic_vase_01", (2.605, 4.42, 0), 0, 1.5, tint=(.72, .62, .50))
model("wicker_basket_01", (8.3, -4.3, 0), 30, 1)

fill(3.6, -4.2, 8.4, 4.2, 3.3, 130, (1, .95, .88))
fill(-8.2, -4, -3.8, 4, 3.3, 60, (1, .95, .88))
sky("kloofendal_43d_clear_puresky", turn=0, power=5.5, limit=2.2, tint=(1, .98, .95), see=.7)
sun(205, 56, 19, (1, .94, .85), 1.3)
picture_lights(3.3, 1.9, 55, (1, .9, .78), 62)
camera("CAM_TRAVEE", (2.2, -3.9, 1.62), (-4, 4.9, 1.6), 62)
camera("CAM_VOUTE", (-3.9, -3.9, 1.62), (-7.5, 4.5, 1.9), 62)
camera("CAM_EST", (3.9, 3.9, 1.62), (8, -4.9, 1.5), 62)
finish(["CAM_ENTREE", "CAM_TRAVEE", "CAM_VOUTE", "CAM_EST"],
       {"TERRAIN": 256, "VOUTE": 1536, "SOL": 4096, "MUR": 4096, "BOIS": 2048, "OBJETS": 1024}, {"Calcaire": .55})
