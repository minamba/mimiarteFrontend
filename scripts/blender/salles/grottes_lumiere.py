"""Les grottes de lumière : écrans de chaux au-dessus de l'eau (plan d'origine : les-grottes-de-lumiere.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("les-grottes-de-lumiere/les-grottes-de-lumiere.glb")
H, DEEP = 3.7, -.09

scanned("Chaux", "beige_wall_001", (4.2, 4.2), (.68, .60, .505), 1.9, strength=1.2, patina=.13)
scanned("Basalte", "concrete_wall_008", (3.6, 3.6), (.47, .46, .45), 1.6, strength=1, patina=.14)
scanned("Calcaire", "beige_wall_001", (4.2, 4.2), (.86, .765, .62), 1.7, strength=1.1, patina=.07)
stone = [toned(read(texture_file("rock_face")), (.43, .39, .34), .6), toned(read(texture_file("dark_rock")), (.41, .375, .33), .6)]
compose("T_dalles", stone, slabs(4.8, 4.8, .8, (.8, 1.2, 1.6)), (4.8, 4.8), (2560, 2560), 2.6, .006, (.12, .105, .09), .12)
material("Dalles", OUT/"T_dalles.jpg", (4.8, 4.8), rough=.35)
material("Eau", emit=caustics("T_eau", 1024, (.13, .86, .76), .42, 0, 6), power=.62, color=(0, .02, .02))
MATS["Eau"]["size"] = (2.3, 2.3)
material("Eau sombre", color=(.014, .020, .020), rough=.05)
material("Acier noir", color=(.016, .016, .017), rough=.4)
material("Lentille", emit=(1, .82, .58), power=9)
ripple = caustics("T_reflets", 768, (1, 1, 1), .0, 1.7, 8)
glass()

def pool(x0, y0, x1, y1, mat="Eau"):
    floor("Eau", x0, y0, x1, y1, DEEP, mat, "EAU")
    e = .004                                            # devant le pied des écrans, jamais dans le même plan
    x0, y0, x1, y1 = x0+e, y0+e, x1-e, y1-e
    for a, b in (((x0, y0), (x0, y1)), ((x0, y1), (x1, y1)), ((x1, y1), (x1, y0)), ((x1, y0), (x0, y0))):
        wall("Bord", a, b, DEEP, 0, "Basalte")

for i, r in enumerate(((4.52, -12, 6, -6), (-6, -6, 6, -2.6), (-.9, -2.6, 6, .4), (-6, .28, -.9, .4), (1.9, .4, 6, 3.4),
                       (-6, 3.28, 1.9, 3.4), (4.25, 3.4, 6, 6), (-6, 6, 6, 9.68), (-1.45, 9.68, 1.45, 10.25), (-6, 10.25, 6, 15))):
    floor(f"Dalles_{i}", *r, 0, "Dalles")
pool(4.0, -12, 4.52, -6)
pool(-6, -2.6, -.9, 0)
pool(-6, .4, 1.9, 3)
pool(-6, 3.4, 4.25, 6)
pool(-6, 9.68, -1.45, 10.25)
pool(1.45, 9.68, 6, 10.25)
# Miroir d'eau rond de l'alcôve, cerné d'une margelle fine.
steps = 48
ring = lambda k, z: [(1.34*k*math.cos(t*math.tau/steps), 11.65+.83*k*math.sin(t*math.tau/steps), z) for t in range(steps)]   # noqa: E731
add("Miroir", ring(1, .012), [tuple(range(steps))], "Eau sombre", "EAU")
inner, outer = ring(1, .012), ring(1.06, .03)
low = ring(1.07, 0)
add("Miroir_bord", inner+outer+low, [(i, steps+i, steps+(i+1) % steps, (i+1) % steps)[::-1] for i in range(steps)]
    + [(steps+i, 2*steps+i, 2*steps+(i+1) % steps, steps+(i+1) % steps)[::-1] for i in range(steps)], "Basalte", "MUR")

# Plafond, fendu au-dessus des derniers bassins ; l'alcôve s'ouvre sur le ciel.
floor("Plafond_couloir", 4, -12, 6, -6, H, "Basalte", "PLAFOND", down=True)
floor("Plafond", -6, -6, 6, 9.72, H, "Basalte", "PLAFOND", down=True)
wall("Couloir_ouest", (4, -12), (4, -6), DEEP, H, "Chaux")
wall("Couloir_nord", (4, -6), (-6, -6), 0, H, "Chaux")
wall("Entree", (6, -12), (4, -12), DEEP, H, "Basalte")
wall("Ouest", (-6, -6), (-6, 10.25), DEEP, H+.7, "Basalte")
wall("Est", (6, 10.25), (6, -12), 0, H+.7, "Basalte")
for name, y, x1 in (("a", 0, -.9), ("b", 3, 1.9), ("c", 6, 4.25)):
    box("Ecran_"+name, (-6, y, DEEP), (x1, y+.28, H), "Chaux", "ECRAN", "BTW")
wall("Fente_sud", (6, 9.72), (-6, 9.72), H, H+.7, "Basalte")
for name, x0, x1 in (("g", -6, -1.1), ("d", 1.1, 6)):
    box("Seuil_"+name, (x0, 10.25, DEEP), (x1, 10.45, H+.7), "Basalte", "ECRAN", "BTW" if x0 < 0 else "BTE")
box("Seuil_linteau", (-1.1, 10.25, 2.5), (1.1, 10.45, H+.7), "Basalte", "ECRAN", "TWE")
wall("Alcove_ouest", (-6, 10.45), (-6, 15), 0, H+.7, "Calcaire")
wall("Fond", (-6, 15), (6, 15), 0, H+.7, "Calcaire")
wall("Alcove_est", (6, 15), (6, 10.45), 0, H+.7, "Calcaire")
for i in range(8):      # lames de béton : le soleil descend en rais
    x = -5.6+1.6*i
    box("Lame", (x-.05, 10.45, H+.1), (x+.05, 15, H+.55), "Calcaire", "ECRAN", "NS")
add("Ciel_alcove", [(-6, 10.45, H+.65), (6, 10.45, H+.65), (6, 15, H+.65), (-6, 15, H+.65)], [(0, 1, 2, 3)], "Verre", "")
add("Ciel_fente", [(-6, 9.72, H+.65), (6, 9.72, H+.65), (6, 10.25, H+.65), (-6, 10.25, H+.65)], [(0, 1, 2, 3)], "Verre", "")
box("Banc", (2.9, 12.1, .36), (3.4, 14.1, .44), "Basalte", "MUR", "")
box("Banc_socle", (3.0, 12.25, 0), (3.3, 13.95, .36), "Acier noir", "MUR", "BT")

# Reflets d'eau projetés sur les écrans, le plafond et le couloir.
TURQUOISE, GOLD = (.42, .93, 1), (1, .78, .48)
for x, y, w in ((-3.4, 0, 2.6), (-2, 3, 3.9), (-.8, 6, 5), (-4, 6, 5)):
    gobo("Reflet_mur", (x, y-1.5, .05), (x+.4, y, .45), 260, TURQUOISE, ripple, 130, .55)
for x, y in ((-3.5, -1.3), (-2.5, 1.7), (-.8, 4.7)):
    gobo("Reflet_plafond", (x, y, .05), (x+1.2, y+.2, H), 340, TURQUOISE, ripple, 125, .8)
for y in (-10.5, -8.2):
    gobo("Reflet_couloir", (5.2, y, .05), (4, y+.6, 1.1), 230, GOLD, ripple, 120, .6)
for x in (-4, 4):
    gobo("Reflet_seuil", (x, 9.0, .05), (x, 10.25, .6), 150, TURQUOISE, ripple, 130, .6)
picture_lights(H-.14, 1.9, 520, (1, .82, .56), 56, only=[f"ART_GDL_00{i}" for i in range(1, 6)], fixture=track_spot("Acier noir", "Lentille", "MUR"))
picture_lights(H+.3, 2.2, 90, (1, .86, .66), 60, only=["ART_GDL_006"])
fill(4.3, -11.5, 5.8, -6.5, H-.1, 45, (1, .8, .58))
fill(-5, -5.5, 5.5, 9, H-.1, 520, (1, .84, .66))

sky("kloofendal_43d_clear_puresky", turn=0, power=1.0, limit=2, tint=(.95, 1, 1.02), see=.7)
sun(165, 58, 5, (1, .87, .66), .6)
bpy.data.objects["CAM_ENSEMBLE"].location = (4.3, -5.1, 1.62)      # trop près de l'angle du couloir pour en repartir
camera("CAM_ECRANS", (5.2, -5.2, 1.62), (-2.5, 3.6, 1.5), 62)
camera("CAM_COULOIR", (5.3, -11.6, 1.62), (4.9, -5, 1.4), 60)
camera("CAM_ALCOVE", (0, 9.2, 1.62), (0, 15, 1.4), 64)
camera("CAM_PUITS", (-4.9, 11, 1.62), (3, 13.6, 1.2), 62)
finish(["CAM_ECRANS", "CAM_COULOIR", "CAM_ALCOVE", "CAM_PUITS"],
       {"SOL": 4096, "PLAFOND": 2048, "MUR": 3072, "ECRAN": 3072, "EAU": 512},
       {"Dalles": .9, "Eau": (1.5, .005), "Eau sombre": (2.0, .003)})
