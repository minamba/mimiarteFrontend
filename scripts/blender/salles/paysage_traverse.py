"""Le paysage traversé : galerie de chêne ouverte sur la lande (plan d'origine : le-paysage-traverse.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403
import commun                                            # noqa: E402

scene = start("le-paysage-traverse/le-paysage-traverse.glb")
H, TOP, SILL = 3.72, 3.05, .5

oak = veneers("oak_veneer_01", (.67, .535, .395), 1.15)
compose("T_parquet", oak, boards(2.88, 4.8, .18, (1.5, 2.4)), (2.88, 4.8), (2048, 3413), 1.5, .0022, (.13, .08, .045), .10)
material("Parquet", OUT/"T_parquet.jpg", (2.88, 4.8), rough=.35, grain=True)
compose("T_plafond", veneers("oak_veneer_01", (.76, .635, .485), 1.05), boards(1.92, 4.8, .12, (1.8, 2.4)), (1.92, 4.8),
        (1365, 3413), 1.5, .004, (.10, .065, .04), .07)
material("Plafond", OUT/"T_plafond.jpg", (1.92, 4.8), rough=.6, grain=True)
scanned("Chene", "oak_veneer_01", (1.2, 1.2), (.74, .60, .445), 1.1, rough=.5, grain=True)
scanned("Enduit", "beige_wall_001", (4.2, 4.2), (.87, .825, .80), 1.3, strength=.8, patina=.035)
material("Acier noir", color=(.018, .018, .018), rough=.4)
material("Joint creux", color=(.02, .018, .016))
material("Lentille", emit=(1, .9, .75), power=9)
glass()

# Sol, plafond et murs s'arrêtent au nu des murs : deux centimètres au soleil dehors bavent sur l'arête, dedans.
floor("Parquet", -5.98, -12.98, 5.98, 12.95, 0, "Parquet")
floor("Plafond", -5.98, -12.98, 5.98, 12.95, H, "Plafond", "PLAFOND", down=True)
# Murs (vus de l'intérieur)
wall("Mur ouest", (-5.98, -12.98), (-5.98, 12.95), 0, H, "Enduit")
wall("Facade sud", (5.98, -12.98), (-5.98, -12.98), 0, H, "Enduit")
wall("Mur nord", (-5.98, 12.95), (1.94, 12.95), 0, H, "Enduit")
wall("Bandeau nord", (1.94, 12.95), (5.98, 12.95), TOP, H, "Enduit")
wall("Bandeau est", (5.98, 12.95), (5.98, -12.98), TOP, H, "Enduit")
wall("Allege est", (5.98, 12.95), (5.98, -12.98), 0, SILL, "Enduit")
box("Cimaise du belvedere", (-1.7, 8.2, 0), (3.3, 8.51, H), "Enduit", "MUR", "BT")
box("Retour de galerie", (-2.71, .05, 0), (-2.48, 4.35, H), "Enduit", "MUR", "BT")
for name, lo, hi in (("ouest", (-5.98, -12.98, 0), (-5.972, 12.95, .018)), ("nord", (-5.98, 12.94, 0), (1.9, 12.95, .018)),
                     ("sud", (-5.98, -12.98, 0), (5.98, -12.97, .018))):
    box("Joint_"+name, lo, hi, "Joint creux", "DIVERS", "B")
box("Joint_cimaise", (-1.704, 8.196, 0), (3.304, 8.514, .018), "Joint creux", "DIVERS", "BT")
box("Joint_retour", (-2.714, .046, 0), (-2.476, 4.354, .018), "Joint creux", "DIVERS", "BT")

# Baie est : tableau de chêne profond, montants, fin châssis d'acier, vitrage.
box("Tablette est", (5.72, -13, SILL-.045), (6.28, 12.95, SILL), "Chene", "BOIS")
box("Linteau est", (5.94, -13, TOP), (6.28, 12.95, TOP+.05), "Chene", "BOIS")
for i in range(14):
    y = -13+2*i
    y = min(max(y, -12.93), 12.9)
    box(f"Montant_{i}", (5.94, y-.035, SILL), (6.28, y+.035, TOP), "Chene", "BOIS", "BT")
    if i < 13:
        a, b = y+.035, min(-13+2*(i+1), 12.9)-.035
        for lo, hi in (((6.17, a, SILL), (6.21, a+.028, TOP)), ((6.17, b-.028, SILL), (6.21, b, TOP)),
                       ((6.17, a, SILL), (6.21, b, SILL+.03)), ((6.17, a, TOP-.03), (6.21, b, TOP))):
            box("Chassis", lo, hi, "Acier noir", "DIVERS")
        add(f"Vitre_{i}", [(6.19, a, SILL), (6.19, b, SILL), (6.19, b, TOP), (6.19, a, TOP)], [(0, 1, 2, 3)], "Verre", "")
# Baie nord toute hauteur.
box("Seuil nord", (1.94, 12.93, 0), (6.02, 13.25, .03), "Chene", "BOIS")
box("Linteau nord", (1.94, 12.93, TOP), (6.1, 13.25, TOP+.05), "Chene", "BOIS")
for i, x in enumerate((1.97, 3.3, 4.63, 5.96)):
    box(f"Montant_nord_{i}", (x-.035, 12.93, .03), (x+.035, 13.25, TOP), "Chene", "BOIS", "BT")
    if i < 3:
        a, b = x+.035, x+1.33-.035
        for lo, hi in (((a, 13.13, .03), (a+.028, 13.17, TOP)), ((b-.028, 13.13, .03), (b, 13.17, TOP)),
                       ((a, 13.13, .03), (b, 13.17, .06)), ((a, 13.13, TOP-.03), (b, 13.17, TOP))):
            box("Chassis_nord", lo, hi, "Acier noir", "DIVERS")
        add(f"Vitre_nord_{i}", [(a, 13.15, .03), (b, 13.15, .03), (b, 13.15, TOP), (a, 13.15, TOP)], [(0, 1, 2, 3)], "Verre", "")
# Poutres de chêne.
for i, y in enumerate((-10.4, -7.65, -3.7, .0, 4.45, 8.0 - .15, 11.6)):
    if i == 5:
        continue
    box(f"Poutre_{i}", (-5.98, y-.07, H-.22), (5.98, y+.07, H+.01), "Chene", "BOIS", "TWE")
# Bancs filants et banc du belvédère.
for y0, y1 in ((-11.8, -2.8), (.2, 9.2)):
    box("Assise", (5.39, y0, .42), (5.97, y1, .48), "Chene", "BOIS")
    n = 6
    for i in range(n+1):
        y = y0+.12+(y1-y0-.24-.05)*i/n
        box("Pied", (5.45, y, 0), (5.92, y+.05, .42), "Chene", "BOIS", "BT")
box("Banc_assise", (.07, 9.88, .37), (3.53, 10.52, .43), "Chene", "BOIS")
for x in (.25, 1.77, 3.3):
    box("Banc_pied", (x, 9.95, 0), (x+.06, 10.45, .37), "Chene", "BOIS", "BT")
# Rails et projecteurs.
box("Rail", (-4.32, -12.6, H-.03), (-4.285, 12.6, H), "Acier noir", "DIVERS", "T")
box("Rail_crete", (-1.4, 10.24, H-.03), (3.0, 10.275, H), "Acier noir", "DIVERS", "T")
picture_lights(H-.14, 1.68, 75, (1, .92, .83), 58, pair=.42, fixture=track_spot("Acier noir", "Lentille"))

sky("autumn_hill_view", turn=float(ARGS[ARGS.index("--turn")+1]) if "--turn" in ARGS else 0, power=5.2, limit=2.0)
sun(118, 37, 7.5, (1, .92, .80))
camera("CAM_LARGE", (-4.6, -12.2, 1.62), (1.5, 2, 1.4), 58)
camera("CAM_BAIE", (-1.6, 6.6, 1.62), (6, -1.5, 1.5), 60)
finish(["CAM_SEUIL", "CAM_BELVEDERE", "CAM_CAP", "CAM_LARGE", "CAM_BAIE"],
       {"SOL": 4096, "PLAFOND": 2048, "MUR": 4096, "BOIS": 3072, "DIVERS": 1024}, {"Parquet": .9})
