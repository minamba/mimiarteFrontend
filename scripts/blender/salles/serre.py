"""La serre : brique chaulée, fonte verte, terre cuite mouillée (plan d'origine : la-serre.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("la-serre/la-serre.glb")
EAVE, RIDGE, X, Y = 3.8, 5.9, 6.55, 10.5

scanned("Brique chaulee", "whitewashed_brick", (2.6, 2.6), (.70, .675, .625), 1.15, strength=1.2, patina=.06)
scanned("Terre cuite sol", "red_brick_floor", (2.2, 2.2), (.36, .235, .18), .75, rough=.32, strength=.5, patina=.12)
scanned("Pierre", "beige_wall_001", (1.6, 1.6), (.52, .495, .44), 1.7, strength=1.4, patina=.16)
material("Fonte", color=(.010, .024, .019), rough=.38)
material("Eau", color=(.010, .020, .014), rough=.04)
material("Terre", color=(.05, .034, .022), rough=1)
material("Lentille", emit=(1, .86, .66), power=7)
glass()

floor("Sol", -6.43, -Y, X, Y, 0, "Terre cuite sol")
wall("Mur_tableaux", (-6.43, -Y), (-6.43, 10.36), 0, EAVE, "Brique chaulee")
wall("Pignon", (-6.43, 10.36), (X, 10.36), 0, EAVE, "Brique chaulee")
add("Pignon_haut", [(-6.55, 10.36, EAVE), (X, 10.36, EAVE), (0, 10.36, RIDGE)], [(0, 1, 2)], "Brique chaulee", "MUR")
box("Refend", (3.27, 2.45, 0), (3.53, 9.65, EAVE), "Brique chaulee", "MUR", "B")
box("Refend_couronne", (3.24, 2.42, EAVE), (3.56, 9.68, EAVE+.06), "Pierre", "MUR", "")
box("Muret_est", (6.42, -Y, 0), (6.66, Y, .62), "Brique chaulee", "MUR", "B")
box("Muret_est_dessus", (6.38, -Y, .62), (6.68, Y, .68), "Pierre", "MUR", "")
for a, b in ((-6.55, -1.1), (1.1, X)):
    box("Muret_sud", (a, -10.66, 0), (b, -10.44, .62), "Brique chaulee", "MUR", "B")
    box("Muret_sud_dessus", (a, -10.68, .62), (b, -10.42, .68), "Pierre", "MUR", "")
# Ossature de fonte : colonnes, fermes, pannes, petits fers et consoles ajourées.
slope = math.atan2(RIDGE-EAVE, X)
roof = lambda x: RIDGE-abs(x)/X*(RIDGE-EAVE)             # noqa: E731
def bar(a, b, r, group="FONTE", sides=6):
    tube("Fer", a, b, r, "Fonte", group, sides)
def arc(c, r, a0, a1, y, t=.016, n=12):
    p = [(c[0]+r*math.cos(a0+(a1-a0)*i/n), y, c[1]+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
    for i in range(n):
        bar(p[i], p[i+1], t)
for i in range(11):
    y = -10+2*i
    for s in (-1, 1):
        obj = box("Arbaletrier", (min(0, s*X), y-.028, EAVE), (max(0, s*X), y+.028, EAVE+.09), "Fonte", "FONTE", "")
        for v in obj.data.vertices:
            v.co.z += roof(v.co.x)-EAVE-.09
        arc((s*(X-1.15 if s > 0 else 6.43-1.15), EAVE-1.0+.0), 1.1, math.pi/2 if s > 0 else math.pi/2, 0 if s > 0 else math.pi, y)
        arc((s*(X-.42 if s > 0 else 6.43-.42), EAVE-.42), .22, 0, math.tau, y, .012, 16)
    bar((-X, y, EAVE-.02), (X, y, EAVE-.02), .022)
    bar((0, y, EAVE-.02), (0, y, RIDGE-.1), .016)
    for s in (-1, 1):
        bar((s*3.3, y, EAVE-.02), (s*3.3, y, roof(3.3)-.08), .014)
        bar((0, y, EAVE-.02), (s*3.3, y, roof(3.3)-.08), .012)
    cylinder("Colonne", (6.36, y, .68), .05, EAVE-.68, "Fonte", "FONTE", 12)
    cylinder("Colonne_base", (6.36, y, .68), .085, .14, "Fonte", "FONTE", 12, .055)
    cylinder("Colonne_tete", (6.36, y, EAVE-.16), .05, .14, "Fonte", "FONTE", 12, .09)
for x in (-X, -3.28, 0, 3.28, X):
    box("Panne", (x-.035, -Y, roof(x)-.10), (x+.035, 10.36, roof(x)-.02), "Fonte", "FONTE", "")
for i in range(42):
    y = -10.5+.5*i
    if i % 4 != 1:
        for s in (-1, 1):
            bar((0, y, RIDGE-.01), (s*X, y, EAVE-.01), .010, sides=4)
        bar((X, y, .68), (X, y, EAVE), .011, sides=4)
for z in (1.7, 2.75):
    box("Lisse_est", (X-.02, -Y, z), (X+.02, Y, z+.03), "Fonte", "FONTE", "")
# Pignon sud vitré et sa porte
for i in range(27):
    x = -6.5+.5*i
    if abs(x) > .95:
        bar((x, -Y, .68), (x, -Y, roof(x)), .011, sides=4)
for x in (-1.05, 0, 1.05):
    box("Porte", (x-.035, -10.54, 0), (x+.035, -10.46, 2.75), "Fonte", "FONTE", "B")
for z in (.0, .62, 1.7, 2.7, EAVE):
    a = 1.05 if z < 1 else 6.5
    box("Lisse_sud", (-a, -10.53, z), (a, -10.47, z+.05), "Fonte", "FONTE", "")
add("Vitre_est", [(X+.01, -Y, .68), (X+.01, Y, .68), (X+.01, Y, EAVE), (X+.01, -Y, EAVE)], [(0, 1, 2, 3)], "Verre", "")
add("Vitre_sud", [(-X, -10.51, 0), (X, -10.51, 0), (X, -10.51, EAVE), (0, -10.51, RIDGE), (-X, -10.51, EAVE)], [(0, 1, 2, 3, 4)], "Verre", "")
for s in (-1, 1):
    add("Vitre_toit", [(0, -Y, RIDGE), (s*X, -Y, EAVE), (s*X, 10.36, EAVE), (0, 10.36, RIDGE)], [(0, 1, 2, 3)], "Verre", "")
# Bassin de pierre
n = 64
def ring(r, z):
    return [(2+r*math.cos(i*math.tau/n), -3+r*math.sin(i*math.tau/n), z) for i in range(n)]
profile = [(1.30, 0), (1.30, .36), (1.38, .40), (1.40, .47), (1.38, .53), (1.10, .55), (1.06, .50), (1.05, .30)]
verts = [v for r, z in profile for v in ring(r, z)]
add("Bassin", verts, [(k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i) for k in range(len(profile)-1) for i in range(n)], "Pierre", "MUR")
add("Eau_bassin", ring(1.06, .40), [tuple(range(n))], "Eau", "EAU")

# Plantes : fougères, feuillages en pot, tous en terre cuite.
POT = (.52, .30, .21)
def pot(x, y, r=.24, h=.42):
    cylinder("Pot", (x, y, 0), r*.72, h, "Pot", "POTS", 20, r)
    cylinder("Pot_bord", (x, y, h-.07), r*1.06, .07, "Pot", "POTS", 20, r*1.1)
    cylinder("Pot_terre", (x, y, h-.02), r*.93, .024, "Terre", "POTS", 20, r*.93)
    return h
scanned("Pot", "clay_plaster", (.9, .9), (.60, .345, .24), 1.1, strength=.8, patina=.12)
# Espèces : (jeu, fins de nom des pièces, échelle, allègement) ; les fougères du commerce sont trop basses sans agrandissement.
KIND = {
    "arbre": ("pachira_aquatica_01", ("bark_d", "leaves_d"), 1.25, .45),
    "arbuste": ("pachira_aquatica_01", ("bark_c", "leaves_c"), 1.15, .5),
    "jeune": ("pachira_aquatica_01", ("bark_a", "leaves_a"), 1.15, .6),
    "anthurium": ("anthurium_botany_01", ("01_a",), 1.0, 1),
    "anthurium2": ("anthurium_botany_01", ("01_c",), 1.25, 1),
    "calathea": ("calathea_orbifolia_01", ("01_a",), 1.35, .6),
    "calathea2": ("calathea_orbifolia_01", ("01_b",), 1.6, .6),
    "fougere": ("fern_02", ("02_b",), 1.15, 1),
    "fougere2": ("fern_02", ("02_c",), 1.3, 1),
}
def plant(kind, x, y, k=1, r=.24, h=.42, base=None):
    asset, pick, size, ratio = KIND[kind]
    z = pot(x, y, r, h) if base is None else base
    model(asset, (x, y, z-.03), rng.uniform(0, math.tau), size*k, "PLANTES", pick=pick, ratio=ratio)
EAST = ["arbre", "fougere", "calathea", "arbuste", "anthurium", "fougere2", "calathea2", "jeune", "fougere", "anthurium2",
        "arbre", "calathea", "fougere2", "anthurium", "arbuste", "fougere", "calathea2", "arbre", "fougere2", "anthurium2"]
for i, kind in enumerate(EAST):
    k, big = rng.uniform(.9, 1.12), kind in ("arbre", "arbuste")
    plant(kind, (5.88 if big or i % 2 else 5.74)+rng.uniform(-.05, .05), -9.5+i*.99+rng.uniform(-.1, .1), k, (.30 if big else .22)*k, (.48 if big else .34)*k)
for x, y, kind, k in ((-5.85, -9.85, "arbre", 1.1), (-5.1, -9.95, "fougere", 1), (-5.95, -3.85, "calathea", 1), (-5.95, 4.9, "fougere2", 1),
                      (-5.85, 9.75, "arbre", 1), (-5.1, 9.9, "anthurium", 1), (2.75, 9.8, "arbuste", 1), (-4.35, 9.95, "fougere", .9),
                      (2.8, 2.1, "anthurium", 1), (4.2, 9.75, "arbre", 1), (4.95, 9.9, "fougere", 1), (2.2, -9.9, "fougere2", 1), (3.0, -9.9, "arbuste", 1)):
    plant(kind, x, y, k, .30 if kind.startswith("arb") else .23, .46 if kind.startswith("arb") else .36)
for a in range(6):
    t = a*math.tau/6+.4
    plant(("fougere", "calathea", "fougere2")[a % 3], 2+.66*math.cos(t), -3+.66*math.sin(t), .85, base=.42)
plant("anthurium", 2, -3, 1.15, base=.42)
picture_lights(3.5, 1.9, 70, (1, .88, .7), 60)

sky("symmetrical_garden", turn=0, power=1.9, limit=2.2, tint=(1, .98, .94), see=.75)
sun(112, 41, 6.5, (1, .86, .62), .8)
camera("CAM_LARGE", (4.3, -9.6, 1.62), (-2.6, 4, 1.7), 66)
camera("CAM_FOND", (-4.6, 1.0, 1.62), (1.5, 10, 2.0), 66)
camera("CAM_BASSIN_2", (-3.2, -5.4, 1.62), (5.5, -1.2, 1.1), 62)
finish(["CAM_LARGE", "CAM_FOND", "CAM_BASSIN_2"],
       {"SOL": 4096, "MUR": 4096, "FONTE": 2048, "POTS": 1024, "EAU": 256}, {"Terre cuite sol": .9})
