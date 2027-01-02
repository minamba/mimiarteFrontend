"""Du crépuscule à l'aube : la voiture voûtée, la nuit indigo, l'aube rose (plan d'origine : du-crepuscule-a-l-aube.glb)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start("du-crepuscule-a-l-aube/du-crepuscule-a-l-aube.glb")
H = 3.0

compose("T_parquet", veneers("oak_veneer_01", (.30, .185, .115), 1.5), boards(1.92, 4.8, .12, (1.2, 2.0)), (1.92, 4.8), (1365, 3413), 1.5,
        .0025, (.03, .018, .01), .2)
material("Parquet", OUT/"T_parquet.jpg", (1.92, 4.8), rough=.22, grain=True)
scanned("Sable", "beige_wall_001", (4.2, 4.2), (.84, .72, .57), 1.5, strength=1, patina=.05)
scanned("Indigo", "beige_wall_001", (4.2, 4.2), (.19, .29, .52), 1.6, strength=1, patina=.10)
scanned("Rose", "beige_wall_001", (4.2, 4.2), (.89, .77, .725), 1.5, strength=1, patina=.05)
scanned("Noyer", "oak_veneer_01", (1.2, 1.2), (.25, .155, .10), 1.4, rough=.4, grain=True)
material("Graphite", color=(.014, .014, .016), rough=.4)
material("Lentille", emit=(1, .82, .58), power=9)
material("Corniche", emit=(1, .66, .34), power=3.2)

# Ville derrière le verre cannelé : taches de néon floues sur la nuit.
w, h = 4096, 384
y, x = np.mgrid[0:h, 0:w].astype(np.float32)
x, y = x/w*18, y/h*1.68
city = np.array([.010, .030, .115], dtype=np.float32)*(1.5-.45*y[..., None])
spots = random.Random(21)
for i in range(46):
    cx, cy = (i+.5)*18/46+spots.uniform(-.2, .2), spots.uniform(.25, 1.35)
    c = spots.choice([(1, .05, .42), (1, .05, .42), (.02, .72, .85), (.02, .72, .85), (1, .62, .06), (.45, .14, 1)])
    r, k = spots.choice([.10, .16, .22, .30]), spots.uniform(.5, 1)
    city = city+np.array(c, dtype=np.float32)*(k*np.exp(-((x-cx)**2+(y-cy)**2)/r**2))[..., None]
srgb = lambda v: np.clip(v, 0, 1)**(1/2.2)               # noqa: E731
write("T_ville", srgb(fluted(city, 288)), 95)
material("Verre ville", emit=OUT/"T_ville.jpg", power=1.15)
# Coucher de soleil derrière la grande paroi.
y, x = np.mgrid[0:1024, 0:2048].astype(np.float32)
y, x = y/1024, x/2048
stops = [(0, (1, .46, .08)), (.14, (1, .36, .09)), (.34, (.95, .22, .17)), (.6, (.52, .18, .34)), (1, (.20, .15, .42))]
veil = y+.05*np.sin(x*5+y*9)+.02*np.sin(x*17+y*23)
sunset = np.dstack([np.interp(veil, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)]).astype(np.float32)
write("T_couchant", srgb(fluted(sunset, 88)), 95)
material("Verre couchant", emit=OUT/"T_couchant.jpg", power=1.35)

floor("Parquet_voiture", -2.5, -6, 2.5, 14, 0, "Parquet")
floor("Parquet_salons", 2.5, 0, 8.5, 14, 0, "Parquet")
# Voûte
n = 28
verts, faces = [], []
for i in range(n+1):
    a = -2.5+5*i/n
    z = H+.04+.52*(1-(a/2.5)**2)
    verts += [(a, -6, z), (a, 14, z)]
for i in range(n):
    faces.append((2*i+1, 2*i+3, 2*i+2, 2*i))
vault = add("Voute", verts, faces, "Sable", "VOUTE")
for p in vault.data.polygons:
    p.use_smooth = True
floor("Plafond_passage", 2.5, 12, 3, 14, H, "Indigo", "MUR", down=True)
floor("Plafond_nuit", 3, 8, 8.5, 14, H, "Indigo", "MUR", down=True)
floor("Plafond_aube", 3, 0, 8.5, 8, H, "Rose", "MUR", down=True)
# Voiture
wall("Quai", (-2.5, -6), (-2.5, 14), 0, H, "Sable")
wall("Jardin", (-2.5, 14), (2.5, 14), 0, H+.58, "Sable")
wall("Entree", (2.5, -6), (-2.5, -6), 0, H+.58, "Sable")
wall("Cote_ville", (2.5, 12), (2.5, -6), 0, H, "Sable", holes=[(0, 18, .7, 2.38)])
box("Tablette", (2.44, -6, .67), (2.62, 12, .7), "Noyer", "BOIS", "E")
pane("Ville", [(2.58, 12, .7), (2.58, -6, .7), (2.58, -6, 2.38), (2.58, 12, 2.38)], "Verre ville", "LUEUR")
for i in range(13):
    yy = min(max(-6+1.5*i, -5.97), 11.97)
    box("Montant", (2.48, yy-.022, .7), (2.57, yy+.022, 2.38), "Graphite", "BOIS", "ETB")
for z in (.7, 2.34):
    box("Traverse", (2.48, -6, z), (2.57, 12, z+.04), "Graphite", "BOIS", "E")
# Corniche lumineuse : la source est cachée par une gorge.
for s in (-1, 1):
    y1 = 14 if s < 0 else 12
    a, b = sorted((s*2.5, s*2.36))
    box("Gorge", (a, -6, H-.06), (b, y1, H-.03), "Sable", "MUR", "")
    a, b = sorted((s*2.5, s*2.44))
    box("Lueur", (a, -5.9, H-.028), (b, y1-.1, H-.012), "Corniche", "LUEUR", "B")
# Salons
wall("Retour_nord", (3, 12), (2.5, 12), 0, H, "Indigo")
wall("Nuit", (2.5, 14), (8.5, 14), 0, H, "Indigo")
wall("Mur_nuit", (8.5, 14), (8.5, 8), 0, H, "Indigo")
wall("Retour_nuit", (3, 8), (3, 12), 0, H, "Indigo")
box("Passage", (3, 7.96, 0), (7, 8.04, H), "Indigo", "MUR", "BTWS")
wall("Passage_aube", (3, 7.955), (7, 7.955), 0, H, "Rose")
wall("Mur_aube", (8.5, 8), (8.5, 0), 0, H, "Rose")
wall("Retour_aube", (3, 0), (3, 7.96), 0, H, "Rose")
wall("Terminus", (8.5, 0), (3, 0), 0, H, "Rose", holes=[(.35, 5.15, .18, 2.8)])
pane("Couchant", [(8.15, -.1, .18), (3.35, -.1, .18), (3.35, -.1, 2.8), (8.15, -.1, 2.8)], "Verre couchant", "LUEUR")
for i in range(5):
    xx = 3.35+1.2*i
    box("Montant_couchant", (max(3.35, xx-.025), -.09, .18), (min(8.15, xx+.025), -.01, 2.8), "Graphite", "BOIS", "S")
for z in (.18, 1.47, 2.75):
    box("Traverse_couchant", (3.35, -.09, z), (8.15, -.01, z+.05), "Graphite", "BOIS", "S")
for lo, hi in (((3.35, -.1, .15), (8.15, 0, .18)), ((3.35, -.1, 2.8), (8.15, 0, 2.83))):
    box("Tableau", lo, hi, "Rose", "MUR", "S")
# Bancs
def bench(x0, y0, x1, y1, feet):
    box("Banc", (x0, y0, .38), (x1, y1, .46), "Noyer", "BOIS")
    for a, b, c, d in feet:
        box("Banc_pied", (a, b, 0), (c, d, .38), "Noyer", "BOIS", "BT")
bench(1.72, 2.5, 2.18, 7.5, [(1.78, v, 2.12, v+.08) for v in (2.65, 4.96, 7.27)])
bench(4.35, .75, 7.15, 1.2, [(v, .8, v+.08, 1.15) for v in (4.5, 5.71, 6.92)])
# Lumières
spot = track_spot("Graphite", "Lentille", "BOIS")
box("Rail", (-.72, -5.5, H+.49), (-.69, 13.4, H+.52), "Graphite", "BOIS", "T")
picture_lights(H+.36, 1.77, 250, (1, .76, .48), 56, only=[f"ART_DCA_00{i}" for i in range(1, 7)], fixture=spot)
picture_lights(H-.14, 1.7, 620, (.66, .79, 1), 62, only=["ART_DCA_007", "ART_DCA_008", "ART_DCA_009"], fixture=spot)
picture_lights(H-.14, 1.9, 170, (1, .86, .76), 64, only=["ART_DCA_010", "ART_DCA_011"], fixture=spot)
fill(-2, -5.5, 2, 13.5, H+.3, 170, (1, .74, .48))
fill(3.3, 8.4, 8.2, 13.6, H-.1, 150, (.42, .58, 1))
fill(3.3, .4, 8.2, 7.6, H-.1, 130, (1, .86, .78))
dark((.3, .35, .6), .02)
# Le sol de marche d'origine s'arrêtait à la voiture : les deux salons s'ouvrent à la visite.
walkable("PASSAGE", 2.4, 12, 3.1, 14)
walkable("NUIT", 3, 8, 8.5, 14)
walkable("PORTE_AUBE", 7, 7.9, 8.5, 8.1)
walkable("AUBE", 3, 0, 8.5, 8)
camera("CAM_VOITURE", (-.6, -5.4, 1.62), (.6, 8, 1.5), 58)
camera("CAM_NUIT", (7.6, 9, 1.62), (3.4, 13.4, 1.5), 64)
camera("CAM_AUBE", (4.2, 7.2, 1.62), (6.2, 0, 1.4), 60)
camera("CAM_VERRE", (-1.6, 1, 1.62), (2.5, 4.4, 1.4), 60)
finish(["CAM_VOITURE", "CAM_NUIT", "CAM_AUBE", "CAM_VERRE"],
       {"SOL": 4096, "VOUTE": 2048, "MUR": 4096, "BOIS": 2048, "LUEUR": 256}, {"Parquet": 1.7})
