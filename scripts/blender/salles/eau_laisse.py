"""Ce que l'eau laisse : strates de travertin, sol poli, fentes de ciel (architecture d'origine : alluvions-c3d522.glb).

Ce GLB est compressé (meshopt, KTX2) : decompresser.mjs en écrit d'abord la version lisible par Blender
dans <assets>/alluvions-clair.glb.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import *                                     # noqa: E402,F403

scene = start(ASSETS/"alluvions-clair.glb", ("WALL_", "CEIL_", "FLOOR_", "PATIO_", "EXT_", "BENCH_"))

# Strates : bruit très étiré, veines fines, pores ; deux laisses sombres (z = 0,45 et 3,6 m).
SIDE, METRES = 4096, 8.
noise = np.random.default_rng(11)
def strata(stretch, scale, seed):
    """Bruit raccordable, étiré à l'horizontale."""
    g = np.random.default_rng(seed).standard_normal((SIDE//2, SIDE//2)).astype(np.float32)
    f = np.fft.rfft2(g)
    fy, fx = np.fft.fftfreq(SIDE//2)[:, None]*SIDE/2, np.fft.rfftfreq(SIDE//2)[None]*SIDE/2
    k = np.hypot(fy/stretch, fx)
    k[0, 0] = 1
    out = np.fft.irfft2(f/k**scale, s=g.shape).astype(np.float32)
    out = np.repeat(np.repeat(out, 2, 0), 2, 1)
    return (out-out.mean())/out.std()
wave = strata(3, 2.2, 1)*.05+strata(6, 1.8, 2)*.012       # ondulation des couches, en mètres
z = np.arange(SIDE, dtype=np.float32)[:, None]/SIDE*METRES+wave
bands = np.random.default_rng(5).standard_normal(4096).astype(np.float32)
def layer(pitch):
    t = z/pitch
    i = np.floor(t).astype(int)
    f = t-i
    f = f*f*(3-2*f)
    return bands[i % 4096]*(1-f)+bands[(i+1) % 4096]*f
tone = .40*layer(.21)+.42*layer(.06)+.45*layer(.022)+.40*layer(.009)+.30*strata(14, 1.1, 3)
base = np.array([.865, .805, .715], dtype=np.float32)
warm = np.array([.050, .047, .044], dtype=np.float32)
rgb = base+warm*tone[..., None]
rgb[..., 2] -= .020*np.clip(layer(.13), 0, 2)
pores = (strata(7, .55, 4) > 2.55) & (layer(.05) > -.2)
rgb[pores] *= .55
for height, thick in ((.45, .045), (3.6, .055)):
    edge = np.abs(z-height-.03*strata(2, 2.4, 7))/(thick*(1+.35*strata(9, 1.2, 8)))
    k = np.clip(1.5-edge, 0, 1)[..., None]
    rgb = rgb*(1-k)+np.array([.44, .41, .385], dtype=np.float32)*(1+.10*layer(.012)[..., None])*k
write("T_travertin", rgb, 94)
height = tone*.5-1.6*pores
gy, gx = np.gradient(height)
n = np.dstack([-gx, -gy, np.full_like(gx, 1.6)])
n /= np.linalg.norm(n, axis=2, keepdims=True)
write("N_travertin", n*.5+.5, 95)
material("Travertin", OUT/"T_travertin.jpg", (METRES, METRES), rough=.75, normal=OUT/"N_travertin.jpg", strength=.8)
scanned("Chaux", "beige_wall_001", (4.2, 4.2), (.935, .91, .87), 1.1, strength=.6)
stone = [toned(read(texture_file("marble_01")), (.865, .815, .735), .4), toned(read(texture_file("beige_wall_001")), (.855, .80, .72), 1.4)]
compose("T_sol", stone, slabs(4.8, 4.8, 1.2, (2.4, 2.4)), (4.8, 4.8), (2560, 2560), 2.6, .004, (.72, .64, .54), .03)
material("Terrazzo", OUT/"T_sol.jpg", (4.8, 4.8), rough=.22)
scanned("Limon", "beige_wall_001", (3, 3), (.72, .62, .50), 1.9, strength=1.4, patina=.10)
scanned("Chene", "oak_veneer_01", (1.2, 1.2), (.64, .45, .28), 1.2, rough=.45, grain=True)
material("Blanc", color=(.85, .84, .82), rough=.4)
material("Lentille", emit=(1, .84, .62), power=9)

for o in [o for o in scene.objects if o.type == "MESH" and o.name.startswith("CEIL_")]:
    plain(o)
for o in [o for o in scene.objects if o.type == "MESH" and o.name.startswith("WALL_R")]:
    sharpen(o)
    carve(o, lambda c, n: abs(n.z) > .9 and abs(c.z) < .01)      # semelles : au niveau du sol, elles le traversaient à l'entrée
# Linteaux : descendus au nu du plafond ; leur dessous est refait d'une pièce (plaques d'origine arrondies et superposées).
import bmesh
DROP, lintels = .004, []
SIDE_WAY, AXIS = Vector((.5, .866, 0)), Vector((.866, -.5, 0))       # passage vers le bras mort : travers et axe
def passage(c, margin=.05):
    return 10.2-margin < c.x < 13.8+margin and 5.95-margin < c.y < 10.15+margin
def tidy(bm, block):
    """Passage : le montant double l'embrasure des deux murs qu'il traverse ; une seule des faces confondues est gardée."""
    faces = {f for v in block for f in v.link_faces}
    jamb = all(passage(v.co) for v in block)
    gone = [f for f in faces if passage(f.calc_center_median()) and abs(f.normal.dot(AXIS if jamb else SIDE_WAY)) > .98]
    if gone:
        print("DOUBLES RETIRES", "montant" if jamb else "mur", len(gone), round(sum(f.calc_area() for f in gone), 2))
        bmesh.ops.delete(bm, geom=gone, context="FACES")
    if gone and not jamb:            # dos des murs, hors de vue : reculé, son arête affleurait au milieu du montant
        left, right = Vector((10.5, 7.52, 0)).dot(SIDE_WAY), Vector((11.7, 9.6, 0)).dot(SIDE_WAY)
        back = Vector((10.5, 7.52, 0)).dot(AXIS)+.3
        for v in block:
            if v.is_valid and passage(v.co) and v.co.dot(AXIS) > back and math.hypot(v.co.x-15.08, v.co.y-6.26) > 3.1:
                for plane, way in ((left, -1), (right, 1)):
                    if abs(v.co.dot(SIDE_WAY)-plane) < .03:
                        v.co += SIDE_WAY*way*.008
for o in [o for o in scene.objects if o.type == "MESH" and o.name.startswith("WALL_R")]:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    todo = set(bm.verts)
    while todo:
        stack, seen = [todo.pop()], set()
        while stack:
            v = stack.pop()
            seen.add(v)
            near = {w for e in v.link_edges for w in e.verts} & todo
            todo -= near
            stack += near
        low = min(v.co.z for v in seen)
        if low < 1:
            tidy(bm, seen)
            continue
        level = math.floor(low*10+.01)/10-DROP
        foot = [v for v in seen if v.co.z < low+.012]          # et le premier rang de l'ancien arrondi
        for v in foot:
            v.co.z = level
        corners = {(round(v.co.x, 3), round(v.co.y, 3)) for v in foot}
        cx, cy = (sum(c[i] for c in corners)/len(corners) for i in (0, 1))
        corners = sorted(corners, key=lambda c: math.atan2(c[1]-cy, c[0]-cx))
        print("LINTEAU", o.name, round(level, 3), corners)
        lintels.append((level, corners))
        bmesh.ops.delete(bm, geom=[f for f in {f for v in foot for f in v.link_faces} if abs(f.normal.z) > .9 and f.calc_center_median().z < level+.02], context="FACES")
        bmesh.ops.dissolve_degenerate(bm, edges=list({e for v in foot if v.is_valid for e in v.link_edges}), dist=.0005)
    bm.to_mesh(o.data)
    bm.free()
for part in ("R0", "R1", "R2"):
    adopt("WALL_"+part, "Travertin", "MUR_A", 30)
for part in ("R3", "R4", "R5"):
    blocks = adopt("WALL_"+part, "Travertin", "MUR_B", 30)
    print("BLOCS", part, swell(blocks))     # linteaux et jambages superposés dans le plan d'origine
    carve(blocks, lambda c, n: n.z < -.5 and 2.95 < c.z < 3.05 and passage(c))      # dessous des linteaux : le plafond du passage
adopt("WALL_CIMAISE", "Chaux", "MUR_A", 30)
for o in pieces(adopt("CEIL_", "Chaux", "PLAFONDS", 30)):
    lo, hi = extent(o)
    if 2.9 < lo[2] < 3.1 or hi[2]-lo[2] < .02:      # passage (dalle croisée dans le plan d'origine) et dessous des linteaux : refaits
        bpy.data.objects.remove(o)
        continue
    o.data.transform(Matrix.Translation((0, 0, -DROP)))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for level, corners in lintels:
        if abs(lo[2]-DROP-level) > .02:
            continue
        middle = Vector([(l+h)/2 for l, h in zip(lo, hi)])
        sides = [(Vector((*a, 0)), Vector((*b, 0))) for a, b in zip(corners, corners[1:]+corners[:1])]
        sides = sorted(sides, key=lambda e: -(e[1]-e[0]).length)[:2]
        best = None
        for a, b in sides:                            # grand côté tourné vers ce plafond
            n = Vector(((b-a).y, -(b-a).x, 0)).normalized()
            d = (middle-a).dot(n)
            if d > 0:
                best = (a, n)
        reach = [v.co for v in bm.verts if best and (v.co-best[0]).dot(best[1]) < -.001]
        if best and len(reach) >= 2:
            bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=best[0], plane_no=-best[1], clear_outer=True)
            print("PLAFOND COUPE", [round(c, 2) for c in lo], round(level, 3), len(reach))
    bm.to_mesh(o.data)
    bm.free()
for i, (level, corners) in enumerate(lintels):
    add(f"Dessous_linteau_{i}", [(x, y, level) for x, y in corners], [list(range(len(corners)))[::-1]], "Chaux", "PLAFONDS")
# Passage vers le bras mort : un seul sol et un seul plafond, du nu du mur à l'arrondi de la salle ronde.
# (les dalles d'origine se superposaient et partageaient la même lumière : la plus basse, noire, effaçait l'autre)
CX, CY, R = 15.08, 6.26, 2.8
ring = {}
for o in [o for o in scene.objects if o.type == "MESH" and o.name.startswith("FLOOR_R5")]:
    for v in o.data.vertices:
        c = o.matrix_world @ v.co
        if abs(math.hypot(c.x-CX, c.y-CY)-R) < .02:
            ring.setdefault(round(math.atan2(c.y-CY, c.x-CX) % math.tau, 2), (c.x, c.y))
    bpy.data.objects.remove(o)
ring = [ring[k] for k in sorted(ring)]
adopt("FLOOR_", "Terrazzo", "SOL", 0)
add("Sol_bras_mort", [(x, y, 0) for x, y in ring], [list(range(len(ring)))], "Terrazzo", "SOL")
start_, end_ = (12.28, 6.48), (13.49, 8.58)             # jambages côté salle ronde
angles = [math.atan2(y-CY, x-CX) % math.tau for x, y in (end_, start_)]
arc = [p for p in ring if angles[0]+.01 < math.atan2(p[1]-CY, p[0]-CX) % math.tau < angles[1]-.01]
outline = [(10.5, 7.52), start_, *reversed(arc), end_, (11.7, 9.6)]
print("PASSAGE", len(ring), [tuple(round(c, 2) for c in p) for p in outline])
add("Sol_passage", [(x, y, 0) for x, y in outline], [list(range(len(outline)))], "Terrazzo", "SOL")
add("Plafond_passage", [(x, y, 2.998) for x, y in outline], [list(range(len(outline)))[::-1]], "Chaux", "PLAFONDS")
patio = adopt("PATIO_", "Limon", "PATIO", 0)
bm = bmesh.new()                       # sols tournés vers le bas : leur lumière était calculée par-dessous, dans le noir
bm.from_mesh(patio.data)
down = [f for f in bm.faces if f.normal.z < -.9]
print("PATIO", [(round(f.calc_center_median().z, 2), round(f.normal.z, 2), round(f.calc_area(), 2)) for f in bm.faces if abs(f.normal.z) > .9])
bmesh.ops.reverse_faces(bm, faces=down)
bm.to_mesh(patio.data)
bm.free()
forget("EXT_")
floor("Terrain", -70, -70, 70, 70, -.04, "Limon", "TERRAIN")      # plaine sèche, et fond du joint creux au pied des murs
adopt("BENCH_", "Chene", "DIVERS", 40)
fixture = track_spot("Blanc", "Lentille")
heights = {"ALV-002": 7.0, "ALV-001": 5.2, "ALV-004": 5.2, "ALV-003": 4.45, "ALV-007": 4.45, "ALV-005": 4.05, "ALV-008": 4.05, "ALV-006": 3.45}
for code, top in heights.items():
    picture_lights(top, 1.9 if code != "ALV-002" else 2.6, 200+max(0, top-4)*130, (1, .84, .64), 46 if top < 6 else 34,
                   only=["ART_"+code], pair=.34, fixture=fixture)

for x0, y0, x1, y1, z, power in ((-1.2, -15.5, 1.2, -6.5, 3.1, 40), (-5, -4, 5, 4.5, 6.9, 420), (-14.5, 16.6, 14.5, 21.5, 4.5, 420), (13, 4.5, 17, 8, 3.5, 40)):
    fill(x0, y0, x1, y1, z, power, (1, .95, .88))
sky("kloofendal_43d_clear_puresky", turn=0, power=4.6, limit=2, tint=(1, .97, .92), see=.6)
sun(196, 52, 15, (1, .86, .66), .6)
camera("CAM_HALL", (-1.6, -4.6, 1.62), (1, 5, 2.1), 62)
camera("CAM_PLAINE", (-12.6, 17, 1.62), (6, 20.6, 1.5), 60)
camera("CAM_BRAS", (11.6, 15.0, 1.62), (7.2, 5, 1.6), 60)
camera("CAM_PASSAGE", (0, -3.5, 1.62), (11.3, 8.6, 2.2), 22)
camera("CAM_LINTEAU", (-2.5, 0, 1.62), (-7, 9, 4.6), 62)
camera("CAM_COULOIR", (9.5, 9.5, 1.62), (13.2, 7.3, 1.3), 75)
camera("CAM_ROTONDE", (16.5, 5.4, 1.62), (11.5, 8.4, 1.5), 70)
camera("CAM_SEUIL", (0, -4, 1.62), (1.5, -6.8, .1), 40)
camera("CAM_NICHE", (10.5, 8.3, 1.62), (6.2, 11.6, .2), 26)
camera("CAM_NICHE_OUEST", (-6, 7.2, 1.2), (-3.4, 7.55, .25), 22)
finish(["CAM_00_ENTREE", "CAM_HALL", "CAM_02_CRUES", "CAM_PLAINE", "CAM_BRAS", "CAM_PASSAGE", "CAM_LINTEAU", "CAM_COULOIR", "CAM_ROTONDE", "CAM_SEUIL"],
       {"SOL": 4096, "PLAFONDS": 2048, "MUR_A": 4096, "MUR_B": 4096, "PATIO": 1024, "TERRAIN": 256, "DIVERS": 1024}, {"Terrazzo": 1.35})
