"""Basse pression : nef de béton coffré face à une mer d'orage (plan d'origine : basse-pression.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("basse-pression/basse-pression.glb")
H = 4.8

scanned("Beton", "wood_textured_concrete", (3.0, 3.0), (.60, .585, .57), 1.35, strength=1, patina=.10, turned=True)
scanned("Beton plafond", "wood_textured_concrete", (3.0, 3.0), (.57, .555, .54), 1.3, strength=1, patina=.12)
scanned("Graphite", "concrete_wall_008", (3.6, 3.6), (.34, .34, .345), 1.6, strength=.9, patina=.12)
slate = [toned(read(texture_file("rock_face")), (.27, .275, .285), .8), toned(read(texture_file("dark_rock")), (.25, .256, .265), .8)]
compose("T_ardoise", slate, slabs(4.8, 4.8, .8, (.8, 1.2, 1.6)), (4.8, 4.8), (2560, 2560), 2.6, .006, (.05, .052, .055), .16)
material("Ardoise", OUT/"T_ardoise.jpg", (4.8, 4.8), rough=.22)
scanned("Pierre banc", "concrete_wall_008", (2, 2), (.44, .43, .415), 1.4, strength=.8, patina=.08)
material("Acier noir", color=(.02, .021, .023), rough=.4)
material("Trou de banche", color=(.03, .028, .026))
material("Lentille", emit=(1, .88, .72), power=9)
glass()

floor("Dallage", -12.3, -6.0, 12.3, 6.0, 0, "Ardoise")
floor("Dallage_seuil", -1.1, -6.2, 1.1, -6.0, 0, "Ardoise")
# Toiture en trois dalles, fendue de deux verrières.
for name, x0, x1 in (("ouest", -12.3, -4.7), ("centre", -3.9, 3.9), ("est", 4.7, 12.3)):
    floor("Plafond_"+name, x0, -6, x1, 6, H, "Beton plafond", "PLAFOND", down=True)
for x in (-4.7, -3.9, 3.9, 4.7):        # épaisseur des dalles, éclairée par le ciel
    a, b = ((x, -6), (x, 6)) if x in (-4.7, 3.9) else ((x, 6), (x, -6))
    wall(f"Rive_{x}", a, b, H, H+.42, "Beton")
for x0, x1 in ((-4.7, -3.9), (3.9, 4.7)):
    for i in range(9):
        y = -6+1.5*i
        box("Chevron", (x0, y-.025, H+.3), (x1, y+.025, H+.38), "Acier noir", "DIVERS")
    add("Verriere", [(x0, -6, H+.36), (x1, -6, H+.36), (x1, 6, H+.36), (x0, 6, H+.36)], [(0, 1, 2, 3)], "Verre", "")
# Murs, vus de l'intérieur ; fente panoramique à l'ouest, baie toute hauteur au sud.
wall("Fond", (-12.3, 6), (12.3, 6), 0, H, "Beton")
wall("Mole est", (12.3, 6), (12.3, -6), 0, H, "Beton")
wall("Facade est", (12.3, -6), (1.1, -6), 0, H, "Beton")
wall("Facade ouest", (-1.1, -6), (-12.3, -6), 0, H, "Beton")
wall("Ouest", (-12.3, -6), (-12.3, 6), 0, H, "Beton", holes=[(0, 12, 1.0, 2.1)])
box("Appui ouest", (-12.62, -6, .9), (-12.3, 6, 1.0), "Beton", "MUR", "BE")
box("Linteau ouest", (-12.62, -6, 2.1), (-12.3, 6, 2.2), "Beton", "MUR", "TE")
for x, s in ((-1.1, 1), (1.1, -1)):
    wall("Tableau sud", *(((x, -6), (x, -6.35)) if s < 0 else ((x, -6.35), (x, -6))), 0, H, "Beton")
# Refends de graphite.
for x in (-4, 4):
    box(f"Refend_nord_{x}", (x-.11, 1.6, 0), (x+.11, 6, H), "Graphite", "MUR", "BTN")
    box(f"Refend_sud_{x}", (x-.11, -6, 0), (x+.11, -3, H), "Graphite", "MUR", "BTS")
# Trous de banche : un tous les 1,2 m.
def ties(name, origin, along_, length, skip=()):
    verts, faces = [], []
    normal = Vector((-along_[1], along_[0], 0))
    for i in range(int(length/1.2)+1):
        for z in (.75, 1.95, 3.15, 4.35):
            s = .6+1.2*i
            if s > length-.2 or any(a < s < b and lo < z < hi for a, b, lo, hi in skip):
                continue
            c = Vector((origin[0]+along_[0]*s, origin[1]+along_[1]*s, z))-normal*.002
            k = len(verts)
            verts += [tuple(c+Vector((along_[0], along_[1], 0))*.016*math.cos(t*math.tau/10)+Vector((0, 0, .016*math.sin(t*math.tau/10)))) for t in range(10)]
            faces.append(tuple(range(k, k+10)))
    add(name, verts, faces, "Trou de banche", "DIVERS")
ties("Banches_fond", (-12.3, 6), (1, 0), 24.6)
ties("Banches_est", (12.3, 6), (0, -1), 12)
ties("Banches_sud_est", (12.3, -6), (-1, 0), 11.2)
ties("Banches_sud_ouest", (-1.1, -6), (-1, 0), 11.2)
ties("Banches_ouest", (-12.3, -6), (0, 1), 12, [(0, 12, .9, 2.2)])
# Vitrages : châssis d'acier fins.
for i in range(5):
    y = -6+3*i
    box("Montant_ouest", (-12.56, max(-6, y-.02), 1.0), (-12.5, min(6, y+.02), 2.1), "Acier noir", "DIVERS")
for z in (1.0, 2.07):
    box("Traverse_ouest", (-12.56, -6, z), (-12.5, 6, z+.03), "Acier noir", "DIVERS")
add("Vitre_ouest", [(-12.53, -6, 1), (-12.53, 6, 1), (-12.53, 6, 2.1), (-12.53, -6, 2.1)], [(0, 1, 2, 3)], "Verre", "")
for x in (-1.1, -.02, 1.06):
    box("Montant_sud", (x, -6.3, 0), (x+.04, -6.23, H), "Acier noir", "DIVERS")
for z in (0, 2.6, H-.04):
    box("Traverse_sud", (-1.1, -6.3, z), (1.1, -6.23, z+.04), "Acier noir", "DIVERS")
add("Vitre_sud", [(-1.1, -6.27, 0), (1.1, -6.27, 0), (1.1, -6.27, H), (-1.1, -6.27, H)], [(0, 1, 2, 3)], "Verre", "")
# Banc monolithe.
box("Banc", (-2.86, -1.7, .06), (-2.14, .9, .42), "Pierre banc", "DIVERS", "")
box("Banc_socle", (-2.78, -1.62, 0), (-2.22, .82, .06), "Acier noir", "DIVERS", "BT")
# Projecteurs discrets.
picture_lights(H-.16, 2.1, 330, (1, .87, .72), 50, pair=.5, fixture=track_spot("Acier noir", "Lentille"))

sky("seal_point_rocks", turn=153, power=6, limit=1.4, tint=(.58, .68, .82), see=.3)
sun(215, 13, 26, (1, .50, .20))
# L'entrée d'origine est dehors, derrière la baie vitrée : la visite commence juste à l'intérieur.
for cam in [o for o in scene.objects if o.name.startswith("CAM_") and o.location.y < -6]:
    cam.location.y = -5.1
camera("CAM_NEF", (-11.2, -4.6, 1.62), (6, 3, 1.7), 58)
camera("CAM_MER", (-1.5, 3.8, 1.62), (.2, -6, 1.7), 60)
camera("CAM_OUEST", (-5.2, -2, 1.62), (-12.5, 1.5, 1.6), 60)
camera("CAM_BRAISE", (4.6, -2.4, 1.62), (8.4, 6, 1.6), 60)
finish(["CAM_NEF", "CAM_MER", "CAM_OUEST", "CAM_BRAISE"],
       {"SOL": 4096, "PLAFOND": 2048, "MUR": 4096, "DIVERS": 1536}, {"Ardoise": 1.5})
