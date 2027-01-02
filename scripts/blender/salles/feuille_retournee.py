"""La Feuille retournée : maison d'hiver, enduit froid et cèdre brûlé (plan d'origine : la-feuille-retournee.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("la-feuille-retournee/la-feuille-retournee.glb")
H, A, B = 3.65, -2.2, 7.7        # hauteur ; axes des deux refends

compose("T_frene", veneers("ash_veneer", (.74, .69, .625), 1.2), boards(2.4, 4.8, .2, (1.6, 2.4)), (2.4, 4.8), (1707, 3413), 1.5,
        .0018, (.24, .21, .18), .05)
material("Frene", OUT/"T_frene.jpg", (2.4, 4.8), rough=.42, grain=True)
slate = [toned(read(texture_file("rock_face")), (.36, .36, .365), .7), toned(read(texture_file("dark_rock")), (.345, .345, .35), .7)]
compose("T_schiste", slate, slabs(4.8, 4.8, .8, (.8, 1.2, 1.6)), (4.8, 4.8), (2560, 2560), 2.6, .005, (.06, .06, .06), .12)
material("Schiste", OUT/"T_schiste.jpg", (4.8, 4.8), rough=.3)
cedar = veneers("flamed_black_veneer", (.31, .28, .26), 1.9)
compose("T_cedre", cedar, boards(1.76, 3.52, .22, (3.52, 3.52)), (1.76, 3.52), (1280, 2560), 1.2, .007, (.012, .011, .01), .25)
material("Cedre", OUT/"T_cedre.jpg", (1.76, 3.52), rough=.6)
compose("T_plafond", cedar, boards(1.92, 4.8, .12, (1.8, 2.4)), (1.92, 4.8), (1024, 2560), 1.2, .005, (.015, .013, .012), .2)
material("Plafond cedre", OUT/"T_plafond.jpg", (1.92, 4.8), rough=.6, grain=True)
scanned("Cedre massif", "flamed_black_veneer", (1.2, 1.2), (.27, .245, .225), 1.7, rough=.55, grain=True)
scanned("Enduit", "beige_wall_001", (4.2, 4.2), (.83, .77, .765), 1.5, strength=1, patina=.06)
scanned("Galets", "gravel_stones", (1.6, 1.6), (.2, .2, .205), 1.2, strength=1)
material("Acier noir", color=(.016, .016, .017), rough=.4)
material("Eau", color=(.012, .014, .016), rough=.04)
material("Lentille", emit=(1, .84, .62), power=9)
glass()

floor("Sol_neige", -6, -12, 6, A, 0, "Frene")
floor("Sol_eau", -6, A, 4.84, B, 0, "Schiste")
floor("Sol_aube", -6, B, 6, 12, 0, "Frene")
# Canal, au ras de sa margelle.
floor("Canal", 4.94, A+.12, 5.97, B-.12, -.015, "Eau", "EAU")
box("Margelle", (4.84, A+.12, -.02), (4.94, B-.12, .05), "Cedre massif", "DIVERS")
# Plafonds : cèdre, puis enduit sous la verrière de l'aube ; trémie au-dessus du jardin de pluie.
floor("Plafond_a", -4.86, -12, 6, A, H, "Plafond cedre", "PLAFOND", down=True)
floor("Plafond_b", -6, -9.7, -4.86, A, H, "Plafond cedre", "PLAFOND", down=True)
floor("Plafond_c", -6, A, 4.75, B, H, "Plafond cedre", "PLAFOND", down=True)
floor("Plafond_aube", -6, B, 6, 11.0, H, "Enduit", "PLAFOND", down=True)
# Murs
wall("Ouest_neige", (-6, -12), (-6, A), 0, H, "Enduit")
wall("Ouest_eau", (-6, A), (-6, B), 0, H, "Enduit")
wall("Ouest_aube", (-6, B), (-6, 12), 0, H+.7, "Enduit")
wall("Fond aube", (-6, 12), (6, 12), 0, H+.7, "Enduit")
wall("Verriere_rive", (6, 11), (-6, 11), H, H+.7, "Enduit")
wall("Est_aube", (6, 12), (6, B), 0, H+.7, "Enduit", holes=[(.25, 3.9, 0, 2.95)])
wall("Est_eau", (5.97, B), (5.97, A), -.1, H+.8, "Cedre")
# Fente de ciel au-dessus du canal.
wall("Fente_rive", (4.75, A), (4.75, B), H, H+.8, "Enduit")
wall("Fente_sud", (5.97, A), (4.75, A), H, H+.8, "Enduit")
wall("Fente_nord", (4.75, B), (5.97, B), H, H+.8, "Enduit")
for i in range(8):
    y = A+(B-A)*i/7
    box("Chevron_canal", (4.75, y-.02, H+.6), (5.97, y+.02, H+.68), "Acier noir", "DIVERS")
add("Verriere_canal", [(4.75, A, H+.7), (5.97, A, H+.7), (5.97, B, H+.7), (4.75, B, H+.7)], [(0, 1, 2, 3)], "Verre", "")
wall("Est_neige", (6, A), (6, -12), 0, H, "Enduit", holes=[(.7, 1.2, 0, H)])
wall("Sud", (6, -12), (-6, -12), 0, H, "Enduit", holes=[(.5, 11.86, 0, 2.95)])
# Refends de cèdre et leurs passages.
for name, y, x0, x1 in (("neige", A, -3.05, -1.15), ("aube", B, .85, 2.75)):
    box(f"Refend_{name}_g", (-6, y-.12, 0), (x0, y+.12, H), "Cedre", "CEDRE", "BTW")
    box(f"Refend_{name}_d", (x1, y-.12, 0), (6, y+.12, H), "Cedre", "CEDRE", "BTE")
    box(f"Linteau_{name}", (x0, y-.12, 2.75), (x1, y+.12, H), "Cedre", "CEDRE", "TWE")
for y in (-10.2, -8.2, -6.2, -4.2, .4, 2.9, 5.4):
    box("Poutre", (-6 if y > -9.7 else -4.86, y-.06, H-.2), (6 if y < A else 4.75, y+.06, H+.01), "Frene", "DIVERS", "TWE")
# Grande baie sur le jardin de neige.
def frame(a, b, top, bars, axis):
    """Châssis d'acier : a->b le long de x ou de y."""
    (x0, y0), (x1, y1) = a, b
    def piece(s0, s1, z0, z1):
        lo, hi = ((x0+s0, y0-.05, z0), (x0+s1, y0+.03, z1)) if axis == "x" else ((x0-.03, y0+s0, z0), (x0+.05, y0+s1, z1))
        box("Chassis", lo, hi, "Acier noir", "DIVERS")
    length = (x1-x0) if axis == "x" else (y1-y0)
    for i in range(bars+1):
        s = (length-.05)*i/bars
        piece(s, s+.05, 0, top)
    piece(0, length, 0, .05)
    piece(0, length, top-.06, top)
    add("Vitre", [(x0, y0, 0), (x1, y1, 0), (x1, y1, top), (x0, y0, top)], [(0, 1, 2, 3)], "Verre", "")
frame((-5.86, -12.05), (5.5, -12.05), 2.95, 5, "x")
frame((6.05, 8.1), (6.05, 11.75), 2.95, 2, "y")
frame((6.05, -3.4), (6.05, -2.9), H, 1, "y")
# Verrière de l'aube et trémie du jardin de pluie.
for i in range(9):
    x = -6+1.5*i
    box("Chevron", (x-.02, 11, H+.5), (x+.02, 12, H+.58), "Acier noir", "DIVERS")
add("Verriere", [(-6, 11, H+.6), (6, 11, H+.6), (6, 12, H+.6), (-6, 12, H+.6)], [(0, 1, 2, 3)], "Verre", "")
# Jardin de pluie : galets, rochers et fougères derrière une vitre.
box("Bac", (-4.9, -12, 0), (-4.84, -9.7, .12), "Cedre massif", "DIVERS", "B")
box("Bac_bout", (-6, -9.76, 0), (-4.84, -9.7, .12), "Cedre massif", "DIVERS", "B")
floor("Galets", -6, -12, -4.9, -9.76, .09, "Galets", "DIVERS")
add("Pluie", [(-4.87, -12, .12), (-4.87, -9.73, .12), (-4.87, -9.73, H), (-4.87, -12, H)], [(0, 1, 2, 3)], "Verre", "")
add("Pluie_bout", [(-6, -9.73, .12), (-4.87, -9.73, .12), (-4.87, -9.73, H), (-6, -9.73, H)], [(0, 1, 2, 3)], "Verre", "")
model("boulder_01", (-5.4, -11.2, .02), 20, .42, ratio=.08, tint=(.33, .33, .32))
model("boulder_01", (-5.55, -10.3, .0), 140, .24, ratio=.06, tint=(.33, .33, .32))
model("fern_02", (-5.3, -10.65, .08), 0, 1)
# Banc de cèdre.
box("Banc", (-.9, 2.0, .38), (-.45, 4.4, .44), "Cedre massif", "DIVERS")
for y in (2.15, 4.2):
    box("Banc_pied", (-.86, y, 0), (-.49, y+.06, .38), "Cedre massif", "DIVERS", "BT")
fill(-4.5, -1.6, 4, 7.1, H-.3, 420, (1, .87, .72))
fill(-4, -11, 5, -3, H-.3, 90, (1, .88, .74))
# Lumière chaude sur les œuvres, filet doré le long du canal.
picture_lights(H-.16, 1.75, 420, (1, .82, .62), 54, fixture=track_spot("Acier noir", "Lentille"))
material("Filet", emit=(1, .62, .3), power=3)
box("Filet_canal", (4.945, A+.14, .03), (4.95, B-.14, .04), "Filet", "DIVERS")

sky("snowy_park_01", turn=90, power=3.4, limit=2, tint=(1.06, .985, .97), see=.55)
camera("CAM_NEIGE", (4.6, -3.2, 1.62), (-3.5, -12, 1.5), 60)
camera("CAM_CANAL", (-4.6, -.8, 1.62), (5.5, 5, 1.3), 60)
camera("CAM_AUBE", (4.9, 8.6, 1.62), (-3, 12, 1.7), 60)
camera("CAM_PLUIE", (-1.8, -7, 1.62), (-5.6, -11, 1), 55)
finish(["CAM_NEIGE", "CAM_CANAL", "CAM_AUBE", "CAM_PLUIE"],
       {"SOL": 4096, "PLAFOND": 2048, "MUR": 3072, "CEDRE": 2048, "DIVERS": 2048, "EAU": 512, "OBJETS": 1024},
       {"Frene": .7, "Schiste": 1.1, "Eau": (2.0, .004)})
