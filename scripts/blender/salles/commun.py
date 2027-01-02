"""Chaîne commune des salles réalistes : matières scannées, lumière calculée par Cycles puis cuite, export web.

Une salle = un script voisin :  blender -b -P salles/<salle>.py -- <sortie> --assets <dossier> [--preview] [--bake]
Le GLB d'origine donne le plan qui fait foi : emplacements ART_*, caméras CAM_*, NAV_FLOOR et collisions COL_*.
Matières, panoramas et objets : Poly Haven (CC0), téléchargés une fois dans <dossier>.
"""
import json
import math
import random
import struct
import sys
import urllib.request
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[3]
ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(ARGS[0])
ASSETS = Path(ARGS[ARGS.index("--assets") + 1])
QUALITY = float(ARGS[ARGS.index("--quality") + 1]) if "--quality" in ARGS else 1
RANGE = 6.0                     # plus forte lumière enregistrée, relue par le moteur
OUT.mkdir(parents=True, exist_ok=True)
(ASSETS/"ph").mkdir(parents=True, exist_ok=True)
rng = random.Random(7)
scene = None
MATS = {}                       # nom -> { mat, size, grain }


# ---------------------------------------------------------------- Poly Haven
def fetch(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        path.with_suffix(".part").write_bytes(urllib.request.urlopen(request, timeout=300).read())
        path.with_suffix(".part").rename(path)
    return path


def files(asset):
    return json.loads(fetch(f"https://api.polyhaven.com/files/{asset}", ASSETS/"ph"/f"{asset}.json").read_text("utf-8"))


def texture_file(asset, kind="Diffuse", res="2k"):
    info = files(asset)
    key = next((k for k in info if k.lower() == kind.lower()), None)
    return fetch(info[key][res]["jpg"]["url"], ASSETS/"ph"/f"{asset}_{kind}_{res}.jpg") if key else None


def read(path):
    image = bpy.data.images.load(str(path))
    w, h = image.size
    px = np.empty(w*h*4, dtype=np.float32)
    image.pixels.foreach_get(px)
    bpy.data.images.remove(image)
    return px.reshape(h, w, 4)[..., :3].copy()


def write(name, rgb, quality=93):
    h, w = rgb.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(rgb, 0, 1)
    image = bpy.data.images.new(name, w, h)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(OUT/f"{name}.jpg")
    image.file_format = "JPEG"
    image.save(quality=quality)
    bpy.data.images.remove(image)
    return OUT/f"{name}.jpg"


def toned(rgb, tint=None, contrast=1.0):
    """Même grain scanné, ramené à la teinte voulue (moyenne sRVB)."""
    mean = rgb.mean(axis=(0, 1))
    rgb = mean+(rgb-mean)*contrast
    return rgb if tint is None else rgb/np.maximum(mean, .02)*np.array(tint, dtype=np.float32)


def clouds(shape, scale=2.2, seed=3):
    """Nuages raccordables (moyenne 0, écart-type 1) : passages de taloche, humidité, patine."""
    h, w = shape
    noise = np.fft.rfft2(np.random.default_rng(seed).standard_normal((h, w)))
    f = np.hypot(np.fft.fftfreq(h)[:, None]*h, np.fft.rfftfreq(w)[None]*w)
    f[0, 0] = 1
    field = np.fft.irfft2(noise/f**scale*(f < 90), s=(h, w))
    return ((field-field.mean())/field.std()).astype(np.float32)[..., None]


def along(rgb):
    """Fil du bois dans le sens vertical de l'image."""
    grey = rgb.mean(axis=2)
    vertical = np.abs(np.diff(grey, axis=0)).mean()
    horizontal = np.abs(np.diff(grey, axis=1)).mean()
    return rgb if vertical < horizontal else np.transpose(rgb, (1, 0, 2)).copy()


def compose(name, sources, pieces, metres, pixels, src_metres, joint=.002, joint_color=(.05, .04, .03), variation=.07):
    """Sol ou mur appareillé : chaque pièce (x, y, l, h, tournée) est découpée à un endroit différent de la matière."""
    W, H = pixels
    px, py = W/metres[0], H/metres[1]
    out = np.empty((H, W, 3), dtype=np.float32)
    out[:] = joint_color
    for x, y, w, h, turned in pieces:
        src = rng.choice(sources)
        sh, sw = src.shape[:2]
        scale = sw/src_metres
        xs = np.arange(int(round((x+joint/2)*px)), int(round((x+w-joint/2)*px)))
        ys = np.arange(int(round((y+joint/2)*py)), int(round((y+h-joint/2)*py)))
        ox, oy = rng.randrange(sw), rng.randrange(sh)
        a = (ox+(xs-xs[0])/px*scale).astype(int)
        b = (oy+(ys-ys[0])/py*scale).astype(int)
        if rng.random() < .5:
            a = a[::-1]
        if rng.random() < .5:
            b = b[::-1]
        tile = np.transpose(src[np.ix_(a % sh, b % sw)], (1, 0, 2)) if turned else src[np.ix_(b % sh, a % sw)]
        gain = 1+rng.uniform(-variation, variation)
        tone = np.array([gain*(1+rng.uniform(-.018, .018)), gain, gain*(1+rng.uniform(-.018, .018))], dtype=np.float32)
        out[np.ix_(ys % H, xs % W)] = tile*tone
    return write(name, out)


def boards(width, length, board, lengths=(1.3, 2.3)):
    """Lames à joints décalés, raccord parfait d'une tuile à l'autre."""
    pieces = []
    for i in range(round(width/board)):
        cuts, y = [], 0
        while y < length-lengths[0]*.6:
            step = min(rng.uniform(*lengths), length-y)
            if length-y-step < lengths[0]*.6:
                step = length-y
            cuts.append((y, step))
            y += step
        shift = rng.uniform(0, length)
        pieces += [(i*board, a+shift, board, s, False) for a, s in cuts]
    return pieces


def slabs(width, length, row, lengths):
    pieces = []
    for i in range(round(length/row)):
        x, shift = 0, rng.uniform(0, width)
        while x < width-.01:
            step = rng.choice(lengths)
            if width-x-step < min(lengths)*.6:
                step = width-x
            pieces.append((x+shift, i*row, step, row, False))
            x += step
    return pieces


# ---------------------------------------------------------------- matières
def material(name, image=None, size=(2, 2), color=(.8, .8, .8), rough=.8, normal=None, strength=.6, grain=False,
             emit=None, power=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    if image:
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(image), check_existing=True)
        links.new(node.outputs[0], bsdf.inputs["Base Color"])
    if normal:
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(normal), check_existing=True)
        node.image.colorspace_settings.name = "Non-Color"
        bump = nodes.new("ShaderNodeNormalMap")
        bump.inputs["Strength"].default_value = strength
        links.new(node.outputs[0], bump.inputs["Color"])
        links.new(bump.outputs[0], bsdf.inputs["Normal"])
    if emit is not None:
        if isinstance(emit, (str, Path)):
            node = nodes.new("ShaderNodeTexImage")
            node.image = bpy.data.images.load(str(emit), check_existing=True)
            links.new(node.outputs[0], bsdf.inputs["Emission Color"])
        else:
            bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = power
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
    MATS[name] = {"mat": mat, "size": size, "grain": grain}
    return name


def scanned(name, asset, size, tint=None, contrast=1.0, rough=.85, strength=.6, grain=False, normal=True, patina=0, turned=False):
    rgb = read(texture_file(asset))
    rgb = toned(along(rgb) if grain else rgb, tint, contrast)
    relief = texture_file(asset, "nor_gl") if normal and not grain else None
    if turned:      # un quart de tour : planches de coffrage couchées
        rgb = np.transpose(rgb[::-1], (1, 0, 2)).copy()
        if relief:
            n = np.transpose(read(relief)[::-1], (1, 0, 2))
            relief = write(f"N_{asset}", np.dstack([1-n[..., 1], n[..., 0], n[..., 2]]), 97)
    if patina:
        rgb = rgb*(1+patina*clouds(rgb.shape[:2]))
    path = write("T_"+name.replace(" ", "_"), rgb)
    return material(name, path, size, rough=rough, normal=relief,
                    strength=strength, grain=grain)


def veneers(asset, tint=None, contrast=1.0):
    return [along(toned(read(texture_file(asset)), tint, contrast))]


def glass():
    return MATS and "Verre" in MATS and "Verre" or material("Verre", color=(.8, .9, .88), rough=.03, alpha=.12)


# ---------------------------------------------------------------- géométrie
TEINTES = {}                    # verre coloré : nom -> (couleur, puissance) de son éclat dans le navigateur


def stained(name, color, power):
    """Vitrail : colore la lumière du soleil pendant la cuisson, puis luit de sa propre couleur à l'écran."""
    material(name, color=color)
    tree = MATS[name]["mat"].node_tree
    veil = tree.nodes.new("ShaderNodeBsdfTransparent")
    veil.inputs["Color"].default_value = (*color, 1)
    tree.links.new(veil.outputs[0], next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    TEINTES[name] = (color, power)
    return name


def add(name, verts, faces, mat, group, uv=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(MATS[mat]["mat"])
    obj["lm"] = group
    obj["matiere"] = mat
    project(obj, mat) if uv is None else uv(obj)
    return obj


def project(obj, mat, offset=None):
    """UV en mètres réels, projetées face par face ; le fil du bois suit la plus grande longueur."""
    size, grain = MATS[mat]["size"], MATS[mat]["grain"]
    data = obj.data
    layer = data.uv_layers.active or data.uv_layers.new(name="UVMap")
    dims = [max(v.co[i] for v in data.vertices)-min(v.co[i] for v in data.vertices) for i in range(3)]
    longest = dims.index(max(dims))
    ox, oy = offset or ((rng.random(), rng.random()) if grain else (0, 0))
    for poly in data.polygons:
        n = [abs(c) for c in poly.normal]
        k = n.index(max(n))
        a, b = [(1, 2), (0, 2), (0, 1)][k]
        if grain and a == longest:
            a, b = b, a
        for i in poly.loop_indices:
            co = data.vertices[data.loops[i].vertex_index].co
            layer.data[i].uv = (co[a]/size[0]+ox, co[b]/size[1]+oy)


SIDES = {"W": (0, 4, 7, 3), "E": (1, 2, 6, 5), "S": (0, 1, 5, 4), "N": (2, 3, 7, 6), "B": (0, 3, 2, 1), "T": (4, 5, 6, 7)}


def box(name, lo, hi, mat, group, skip="", turn=0, offset=None):
    """Pavé ; skip = faces jamais vues (W E S N B T), non exportées."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    verts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    obj = add(name, verts, [f for k, f in SIDES.items() if k not in skip], mat, group,
              uv=(lambda o: project(o, mat, offset)) if offset else None)
    if turn:
        c = Vector(((x0+x1)/2, (y0+y1)/2, 0))
        obj.data.transform(Matrix.Translation(c) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Translation(-c))
    return obj


def floor(name, x0, y0, x1, y1, z, mat, group="SOL", down=False, grid=0):
    """Plan horizontal (sol ou plafond), découpé pour suivre la tuile."""
    face = (0, 3, 2, 1) if down else (0, 1, 2, 3)
    return add(name, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [face], mat, group)


def wall(name, a, b, z0, z1, mat, group="MUR", holes=()):
    """Paroi verticale vue depuis la droite de a->b (pièce parcourue dans le sens des aiguilles) ; holes = [(s0, s1, z0, z1)] en mètres le long du mur."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    length = (b-a).length
    d = (b-a)/length
    xs = sorted({0, length, *[v for h in holes for v in h[:2]]})
    zs = sorted({z0, z1, *[v for h in holes for v in h[2:]]})
    verts, faces = [], []
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            s, z = (xs[i]+xs[i+1])/2, (zs[j]+zs[j+1])/2
            if any(h[0] < s < h[1] and h[2] < z < h[3] for h in holes):
                continue
            k = len(verts)
            for s, z in ((xs[i], zs[j]), (xs[i+1], zs[j]), (xs[i+1], zs[j+1]), (xs[i], zs[j+1])):
                p = a+d*s
                verts.append((p.x, p.y, z))
            faces.append((k, k+1, k+2, k+3))
    return add(name, verts, faces, mat, group)


def cylinder(name, base, radius, height, mat, group, steps=20, top=None):
    x, y, z = base
    top = radius if top is None else top
    verts = [(x+r*math.cos(i*math.tau/steps), y+r*math.sin(i*math.tau/steps), h)
             for r, h in ((radius, z), (top, z+height)) for i in range(steps)]
    faces = [(i, (i+1) % steps, steps+(i+1) % steps, steps+i) for i in range(steps)]
    obj = add(name, verts, faces+[tuple(range(steps))[::-1], tuple(range(steps, 2*steps))], mat, group)
    for p in obj.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return obj


def model(asset, location, turn=0, scale=1, group="OBJETS", res="1k", pick=None, tint=None, ratio=1, z_up=True, solid=True):
    """Objet scanné Poly Haven posé dans la salle. pick : sous-chaîne du nom, ou tuple de fins de nom (jeux de plusieurs plantes)."""
    info = files(asset)["gltf"][res]["gltf"]
    folder = ASSETS/"ph"/asset
    path = fetch(info["url"], folder/f"{asset}_{res}.gltf")
    for name, item in info["include"].items():
        fetch(item["url"], folder/name)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    fresh = [o for o in bpy.data.objects if o not in before]
    kept = [o for o in fresh if o.type == "MESH" and (pick is None or (pick in o.name if isinstance(pick, str)
                                                       else o.name.split(".")[0].endswith(pick)))]
    if not kept:
        raise SystemExit(f"{asset} : aucun objet {pick} parmi {[o.name for o in fresh]}")
    for o in fresh:
        if o not in kept and o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    obj = join(asset, kept)
    for o in [o for o in bpy.data.objects if o not in before and o != obj]:
        bpy.data.objects.remove(o, do_unlink=True)
    xs = [v.co for v in obj.data.vertices]
    cx, cy = ((min(c[i] for c in xs)+max(c[i] for c in xs))/2 for i in (0, 1))
    low = min(c.z for c in xs)
    obj.data.transform(Matrix.Translation(Vector(location)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(scale, 4)
                       @ Matrix.Translation((-cx, -cy, -low if z_up else 0)))
    if ratio < 1:
        mod = obj.modifiers.new("allege", "DECIMATE")
        mod.ratio = ratio
        select([obj])
        bpy.ops.object.modifier_apply(modifier="allege")
    obj["lm"] = group
    if solid and group.startswith("OBJETS"):
        lo, hi = ([f(v.co[i] for v in obj.data.vertices) for i in range(3)] for f in (min, max))
        if lo[2] < .3 and hi[2]-lo[2] > .15:
            col(asset, lo, hi)
    if tint:
        for mat in obj.data.materials:
            retint(mat, tint)
    return obj


def retint(mat, tint):
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    link = bsdf.inputs["Base Color"].links
    if not link or not getattr(link[0].from_node, "image", None) or mat.get("teinte"):
        return
    image = link[0].from_node.image
    w, h = image.size
    px = np.empty(w*h*4, dtype=np.float32)
    image.pixels.foreach_get(px)
    rgb = tint(px.reshape(h, w, 4)[..., :3].copy()) if callable(tint) else toned(px.reshape(h, w, 4)[..., :3], tint)
    path = write("T_"+image.name.split(".")[0]+f"_{abs(hash(str(tint))) % 999}", rgb)
    link[0].from_node.image = bpy.data.images.load(str(path))
    mat["teinte"] = True


def col(name, lo, hi):
    obj = box("COL_"+name, lo, hi, next(iter(MATS)), "")
    obj.hide_render = True
    return obj


# ---------------------------------------------------------------- mise en place
def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def join(name, objects):
    select(objects)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len({o.data for o in objects}) < len(objects):
        bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    return obj


def start(glb, keep=()):
    """Plan d'origine : ne garde que repères, sol de marche et collisions."""
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(ROOT/"public/exhibitions"/glb))
    for o in list(scene.objects):
        if o.type == "MESH" and not o.name.startswith(("COL_", "NAV_FLOOR", *keep)):
            bpy.data.objects.remove(o, do_unlink=True)
        elif o.type == "LIGHT":
            bpy.data.objects.remove(o, do_unlink=True)
        elif o.type == "MESH":
            o.hide_render = True
    marker = bpy.data.objects.new("RENDER_REALISTE", None)
    scene.collection.objects.link(marker)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.max_bounces = 12
    scene.cycles.diffuse_bounces = 8
    scene.cycles.transparent_max_bounces = 16
    scene.cycles.sample_clamp_indirect = 8
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = .5
    return scene


def adopt(name, mat, group, smooth=35):
    """Pièce du GLB d'origine gardée telle quelle, habillée d'une matière de la salle."""
    obj = join(name, [o for o in scene.objects if o.type == "MESH" and o.name.startswith(name)])
    obj.hide_render = False
    obj.data.materials.clear()
    obj.data.materials.append(MATS[mat]["mat"])
    while obj.data.uv_layers:
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
    while obj.data.color_attributes:
        obj.data.color_attributes.remove(obj.data.color_attributes[0])
    for poly in obj.data.polygons:
        poly.material_index = 0
    obj["lm"], obj["matiere"] = group, mat
    project(obj, mat)
    if smooth:
        select([obj])
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    return obj


def carve(obj, test):
    """Retire les faces désignées par test(centre, normale) ; la pièce n'a plus que les autres."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    gone = [f for f in bm.faces if test(f.calc_center_median(), f.normal)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    return len(gone)


def pieces(obj, smooth=35):
    """Sépare les pièces non jointives d'un maillage d'origine ; rend les objets, groupe et matière conservés."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005)
    bm.to_mesh(obj.data)
    bm.free()
    before = set(scene.objects)
    select([obj])
    bpy.ops.mesh.separate(type="LOOSE")
    parts = [obj]+[o for o in scene.objects if o not in before]
    for o in parts:          # faces tournées vers l'extérieur de la pièce, arêtes vives rétablies après la soudure
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if len({round(v.co.z, 3) for v in bm.verts}) == 1 and sum(f.normal.z*f.calc_area() for f in bm.faces) > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)          # plaque seule : elle regarde vers le bas
        bm.to_mesh(o.data)
        bm.free()
        select([o])
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth), keep_sharp_edges=False)
    return parts


def plain(obj):
    """Oublie les normales enregistrées dans le GLB d'origine : elles ne valent plus dès que la pièce est retouchée."""
    print("NORMALES", obj.name, [a.name for a in obj.data.attributes if a.domain != "POINT"])
    for name in ("custom_normal", "sharp_edge", "sharp_face"):
        if name in obj.data.attributes:
            obj.data.attributes.remove(obj.data.attributes[name])


def sharpen(obj, depth=.026, thin=.03):
    """Arêtes arrondies de 1 à 2 cm ramenées à des arêtes vives : trop fines pour l'image de lumière, et vides au pied du mur."""
    import bmesh
    obj.data = obj.data.copy()
    obj.data.transform(obj.matrix_world)
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005)
    blocks, todo = [], set(bm.verts)
    while todo:
        stack, seen = [todo.pop()], set()
        while stack:
            v = stack.pop()
            seen.add(v)
            near = {w for e in v.link_edges for w in e.verts} & todo
            todo -= near
            stack += near
        blocks.append(seen)
    full = [b for b in blocks if len(b) > 4]
    for cap in [b for b in blocks if len(b) <= 4]:       # face d'about restée détachée : rendue à son bloc
        full.sort(key=lambda b: min((v.co-w.co).length for v in cap for w in b))
        full[0] |= cap
    target, farthest = {}, 0
    for block in full:
        planes, done = [], set()
        for seed in {f for v in block for f in v.link_faces}:
            if seed in done:
                continue
            stack, members = [seed], [seed]
            done.add(seed)
            while stack:
                f = stack.pop()
                for g in {g for e in f.edges for g in e.link_faces}-done:
                    if g.normal.dot(seed.normal) > .9995:
                        done.add(g)
                        stack.append(g)
                        members.append(g)
            points = np.array([v.co for v in {v for f in members for v in f.verts}])
            area = sum(f.calc_area() for f in members)
            if area/max(np.linalg.norm(np.ptp(points, axis=0)), 1e-9) > thin:
                big = max(members, key=lambda f: f.calc_area())
                corners = np.array([[v.co for v in t] for f in members for t in ([f.verts[0], f.verts[i], f.verts[i+1]] for i in range(1, len(f.verts)-1))])
                planes.append((np.array(big.normal), float(big.normal.dot(big.verts[0].co)), corners))
        for v in block:
            p = np.array(v.co)
            rows = []
            for n, d, corners in planes:
                if abs(n @ p-d) < depth:
                    from mathutils.geometry import closest_point_on_tri
                    if min((closest_point_on_tri(v.co, *map(Vector, t))-v.co).length for t in corners) < depth*1.5:
                        rows.append((n, d-n @ p))
            if rows:
                move = np.linalg.pinv(np.array([r[0] for r in rows]), rcond=.03) @ np.array([r[1] for r in rows])
                size = np.linalg.norm(move)
                if size < depth*3:
                    target[v] = v.co+Vector(move)
                    farthest = max(farthest, size)
                else:
                    print("ARETE ?", obj.name, [round(c, 3) for c in v.co], round(size, 3), len(rows))
    for v, co in target.items():
        v.co = co
    for block in full:
        bmesh.ops.remove_doubles(bm, verts=[v for v in block if v.is_valid], dist=.001)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0005)
    bm.normal_update()
    slim = sum(1 for f in bm.faces if f.calc_area()/max(e.calc_length() for e in f.edges) < .012)
    print("ARETES VIVES", obj.name, "blocs", len(full), "recul max", round(farthest, 3), "faces", len(bm.faces), "fines restantes", slim)
    bm.to_mesh(obj.data)
    bm.free()
    plain(obj)


def swell(obj, step=.0003):
    """Blocs pleins posés face contre face : chacun gonflé d'un écart différent (fraction de millimètre), plus aucune face confondue."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    where = {}
    for v in bm.verts:
        where.setdefault(tuple(round(c, 4) for c in v.co), []).append(v)
    todo, blocks = set(bm.verts), []
    while todo:                                  # blocs = faces reliées par des sommets au même endroit
        stack, seen = [todo.pop()], set()
        while stack:
            v = stack.pop()
            seen.add(v)
            near = ({w for e in v.link_edges for w in e.verts} | set(where[tuple(round(c, 4) for c in v.co)])) & todo
            todo -= near
            stack += near
        blocks.append(seen)
    for i, block in enumerate(sorted(blocks, key=len)):
        normals = {}
        for v in block:
            for f in v.link_faces:
                normals.setdefault(tuple(round(c, 4) for c in v.co), []).append(f.normal.copy())
        for v in block:
            push, unique = Vector(), []
            for n in normals.get(tuple(round(c, 4) for c in v.co), ()):
                if all(n.dot(u) < .99 for u in unique):
                    unique.append(n)
                    push += n
            v.co += push*step*(i % 40)
    bm.to_mesh(obj.data)
    bm.free()
    return len(blocks)


def around(obj, skip=("vase", "basket")):
    """Retire d'un sol ce qui passe sous les murs et les bancs (boîtes COL_) : leur noir débordait au pied du mur."""
    import bmesh
    boxes = []
    for o in [o for o in scene.objects if o.type == "MESH" and o.name.startswith("COL_") and not any(s in o.name for s in skip)]:
        c = [o.matrix_world @ v.co for v in o.data.vertices]
        lo, hi = [min(v[i] for v in c) for i in range(3)], [max(v[i] for v in c) for i in range(3)]
        if lo[2] < .05:
            inset = .06 if hi[2] < 1 else 0          # banc : sa boîte déborde de la forme arrondie
            boxes.append(([c+inset for c in lo], [c-inset for c in hi]))
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for lo, hi in boxes:
        for i in (0, 1):
            for at in (lo[i], hi[i]):
                normal = Vector((i == 0, i == 1, 0))
                near = [f for f in bm.faces if all(max(v.co[k] for v in f.verts) > lo[k]-.001 and min(v.co[k] for v in f.verts) < hi[k]+.001 for k in (0, 1))]
                bmesh.ops.bisect_plane(bm, geom=list({*near, *(e for f in near for e in f.edges), *(v for f in near for v in f.verts)}),
                                       plane_co=normal*at, plane_no=normal)
    gone = [f for f in bm.faces if any(all(lo[k] < f.calc_center_median()[k] < hi[k] for k in (0, 1)) for lo, hi in boxes)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    print("SOL DECOUPE", len(boxes), "emprises,", len(gone), "faces retirées,", len(obj.data.polygons), "gardées")


def clip(obj, x0, y0, x1, y1):
    """Coupe une pièce au nu des murs : ce qui dépasse dehors, au soleil, déborde sur l'arête intérieure."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for co, no in (((x0, 0, 0), (-1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, y0, 0), (0, -1, 0)), ((0, y1, 0), (0, 1, 0))):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(obj.data)
    bm.free()


def extent(obj):
    return [[f(v.co[i] for v in obj.data.vertices) for i in range(3)] for f in (min, max)]


def forget(*prefixes):
    for o in [o for o in scene.objects if o.name.startswith(prefixes)]:
        bpy.data.objects.remove(o, do_unlink=True)


def slots():
    """[(nom, centre, normale)] des emplacements d'œuvres."""
    return [(o.name, o.matrix_world.translation.copy(), (o.matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized())
            for o in scene.objects if o.name.startswith("ART_")]


SKY = {}


def sky_pixels(res):
    """Panorama prêt à l'emploi (soleil écrêté, teinte, puissance) ; haut du ciel pris au besoin dans un autre cliché."""
    def load(asset):
        path = fetch(files(asset)["hdri"][res]["hdr"]["url"], ASSETS/"ph"/f"{asset}_{res}.hdr")
        image = bpy.data.images.load(str(path))
        w, h = image.size
        px = np.empty(w*h*4, dtype=np.float32)
        image.pixels.foreach_get(px)
        bpy.data.images.remove(image)
        return px.reshape(h, w, 4)[..., :3]
    px = np.minimum(load(SKY["asset"]), SKY["limit"])*np.array(SKY["tint"], dtype=np.float32)
    if SKY["top"]:
        other = np.minimum(load(SKY["top"]), SKY["limit"])*np.array(SKY["top_tint"], dtype=np.float32)
        other = np.roll(other, int(SKY["top_turn"]/360*other.shape[1]), axis=1)
        lat = (np.arange(px.shape[0])+.5)/px.shape[0]*180-90
        low, high = SKY["blend"]
        k = np.clip((lat-low)/(high-low), 0, 1)[:, None, None].astype(np.float32)
        k = k*k*(3-2*k)
        px = px*(1-k)+other*k
    return px*SKY["power"]


def sky(asset, turn=0, power=1, limit=2.2, tint=(1, 1, 1), top=None, top_tint=(1, 1, 1), top_turn=0, blend=(1, 7), see=1):
    """Panorama ; turn (degrés) le fait tourner ; son soleil est écrêté (le nôtre le remplace).
    see : clarté du paysage regardé à travers les vitres, par rapport à la lumière qu'il donne."""
    SKY.update(see=see, asset=asset, power=power, limit=limit, tint=tint, turn=turn, top=top, top_tint=top_tint, top_turn=top_turn, blend=blend)
    px = sky_pixels("4k")
    h, w = px.shape[:2]
    image = bpy.data.images.new("Ciel", w, h, float_buffer=True, is_data=True)
    image.pixels.foreach_set(np.dstack([px, np.ones((h, w, 1), dtype=np.float32)]).ravel())
    image.pack()
    world = bpy.data.worlds.new("Ciel")
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    env = nodes.new("ShaderNodeTexEnvironment")
    env.image = image
    mapping, coords = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexCoord")
    links.new(coords.outputs["Generated"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    mapping.inputs["Rotation"].default_value[2] = -math.radians(turn)
    links.new(env.outputs["Color"], nodes["Background"].inputs[0])
    path, level = nodes.new("ShaderNodeLightPath"), nodes.new("ShaderNodeMapRange")
    links.new(path.outputs["Is Camera Ray"], level.inputs["Value"])
    level.inputs["To Min"].default_value, level.inputs["To Max"].default_value = 1, see
    links.new(level.outputs[0], nodes["Background"].inputs[1])


def dark(color=(0, 0, 0), power=0):
    world = bpy.data.worlds.new("Nuit")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*color, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = power


def light(kind, name, location, target=None, energy=100, color=(1, 1, 1), **options):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, color
    for key, value in options.items():
        setattr(data, key, value)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    if target is not None:
        obj.rotation_euler = (Vector(target)-Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


def sun(azimuth, elevation, energy, color=(1, .89, .74), size=.9):
    """Azimut (degrés) d'où vient le soleil : 0 = +Y, 90 = +X."""
    a, e = math.radians(azimuth), math.radians(elevation)
    away = Vector((math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e)))
    return light("SUN", "Soleil", away*20, (0, 0, 0), energy, color, angle=math.radians(size))


def picture_lights(height, distance=1.7, energy=85, color=(1, .88, .76), angle=54, only=None, aim=1.75, pair=0, fixture=None):
    """Un spot (ou deux, écartés de pair) devant chaque œuvre."""
    for name, c, n in slots():
        if only and name not in only:
            continue
        side = Vector((-n.y, n.x, 0))
        for k in ((-1, 1) if pair else (0,)):
            place = Vector((c.x, c.y, height))+n*distance+side*pair*k
            light("SPOT", "Spot_"+name, place, (c.x+side.x*pair*k*.5, c.y+side.y*pair*k*.5, aim), energy/(2 if pair else 1),
                  color, spot_size=math.radians(angle), spot_blend=.9, shadow_soft_size=.06)
            if fixture:
                fixture(place, (Vector((c.x, c.y, aim))-place).normalized())


def caustics(name, size=768, tint=(1, 1, 1), base=0., seed=0., power=8):
    """Nappe de lumière sous l'eau, raccordable (sommes d'ondes itérées)."""
    v, u = np.mgrid[0:size, 0:size].astype(np.float32)/size*math.tau
    px, py = u-250, v-250
    i_x, i_y, c = px.copy(), py.copy(), np.ones_like(u)
    for n in range(5):
        t = (seed+23)*(1-3.5/(n+1))
        i_x, i_y = px+np.cos(t-i_x)+np.sin(t+i_y), py+np.sin(t-i_y)+np.cos(t+i_x)
        c += 1/np.maximum(np.hypot(px/(np.sin(i_x+t)/.005), py/(np.cos(i_y+t)/.005)), 1e-4)
    c = np.abs(1.17-(c/5)**1.4)**power
    c = np.clip(c/np.percentile(c, 99), 0, 1)[..., None]
    return write(name, base*np.array(tint, dtype=np.float32)+(1-base)*c*np.array(tint, dtype=np.float32))


def gobo(name, location, target, energy, color, image, angle=90, repeat=1.):
    """Projecteur d'image : reflets d'eau jetés sur un mur ou un plafond."""
    obj = light("SPOT", name, location, target, energy, color, spot_size=math.radians(angle), spot_blend=1, shadow_soft_size=.01)
    obj.data.use_nodes = True
    nodes, links = obj.data.node_tree.nodes, obj.data.node_tree.links
    emission = next(n for n in nodes if n.type == "EMISSION")
    coords, split = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ")
    links.new(coords.outputs["Normal"], split.inputs[0])
    merge = nodes.new("ShaderNodeCombineXYZ")
    for i, axis in enumerate("XY"):
        div = nodes.new("ShaderNodeMath")
        div.operation = "DIVIDE"
        links.new(split.outputs[axis], div.inputs[0])
        links.new(split.outputs["Z"], div.inputs[1])
        scale = nodes.new("ShaderNodeMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = repeat
        links.new(div.outputs[0], scale.inputs[0])
        links.new(scale.outputs[0], merge.inputs[i])
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = bpy.data.images.load(str(image), check_existing=True)
    links.new(merge.outputs[0], picture.inputs["Vector"])
    links.new(picture.outputs["Color"], emission.inputs["Color"])
    return obj


def pane(name, corners, mat, group):
    """Panneau dont l'image couvre exactement la face (bas gauche, bas droit, haut droit, haut gauche)."""
    def uv(obj):
        layer = obj.data.uv_layers.new(name="UVMap")
        for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            layer.data[i].uv = c
    return add(name, corners, [(0, 1, 2, 3)], mat, group, uv=uv)


def fluted(rgb, count):
    """Verre cannelé : chaque cannelure étale ce qui est derrière elle et luit sur son arête."""
    h, w = rgb.shape[:2]
    x = np.arange(w)/w*count
    cell, f = np.floor(x), x-np.floor(x)
    src = ((cell+.5+(f-.5)*3.2)/count*w).astype(int) % w
    shade = (.72+.5*np.sin(np.pi*f)**2+.5*np.exp(-((f-.3)/.07)**2))[None, :, None]
    return rgb[:, src]*shade.astype(np.float32)


def fill(x0, y0, x1, y1, z, energy, color=(1, 1, 1)):
    """Lumière d'appoint douce, sous le plafond : la pièce se lit sans voir d'où elle vient."""
    obj = light("AREA", "Appoint", ((x0+x1)/2, (y0+y1)/2, z), ((x0+x1)/2, (y0+y1)/2, 0), energy, color, shape="RECTANGLE", size=x1-x0, size_y=y1-y0)
    obj.visible_glossy = obj.visible_camera = False
    return obj


def tube(name, a, b, radius, mat, group, steps=14):
    obj = cylinder(name, (0, 0, 0), radius, (Vector(b)-Vector(a)).length, mat, group, steps)
    obj.data.transform(Matrix.Translation(Vector(a)) @ (Vector(b)-Vector(a)).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return obj


def track_spot(metal, lens, group="DIVERS"):
    """Projecteur sur rail, orienté vers l'œuvre."""
    def make(place, aim):
        top = place+Vector((0, 0, .1))
        tube("Spot_tige", top, place, .008, metal, group, 8)
        tube("Spot_corps", place-aim*.07, place+aim*.07, .032, metal, group)
        tube("Spot_lentille", place+aim*.0705, place+aim*.072, .025, lens, group)
    return make


def walkable(name, x0, y0, x1, y1):
    """Étend le sol de marche du plan d'origine (invisible, relu par la navigation)."""
    mesh = bpy.data.meshes.new("NAV_"+name)
    mesh.from_pydata([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [], [(0, 1, 2, 3)])
    obj = bpy.data.objects.new("NAV_"+name, mesh)
    obj.hide_render = True
    scene.collection.objects.link(obj)


def camera(name, location, target, fov=50):
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.angle = math.radians(fov)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target)-Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


# ---------------------------------------------------------------- aperçu, cuisson, export
def preview(cameras, samples=96, size=(960, 540)):
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.image_settings.file_format = "JPEG"
    for name in cameras:
        scene.camera = bpy.data.objects[name]
        scene.render.filepath = str(OUT/f"apercu-{name}.jpg")
        bpy.ops.render.render(write_still=True)


def denoise(pixels, width, height, name):
    """OIDN : l'image est posée sur un plan lumineux et rendue pixel pour pixel par Cycles."""
    studio = bpy.data.scenes.new("DEBRUITAGE")
    studio.render.engine = "CYCLES"
    c = studio.cycles
    c.device, c.samples, c.use_adaptive_sampling = "GPU", 1, False
    c.pixel_filter_type, c.filter_width = "BOX", .01
    c.use_denoising, c.denoiser, c.denoising_input_passes = True, "OPENIMAGEDENOISE", "RGB"
    studio.render.resolution_x, studio.render.resolution_y = width, height
    studio.render.image_settings.file_format = "OPEN_EXR"
    studio.render.image_settings.color_depth = "32"
    image = bpy.data.images.new("bruit", width, height, float_buffer=True, is_data=True)
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    w, h = (1, height/width) if width >= height else (width/height, 1)
    plane = bpy.data.meshes.new("plan")
    plane.from_pydata([(-w/2, -h/2, 0), (w/2, -h/2, 0), (w/2, h/2, 0), (-w/2, h/2, 0)], [], [(0, 1, 2, 3)])
    layer = plane.uv_layers.new()
    for i, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        layer.data[i].uv = uv
    mat = bpy.data.materials.new("lumineux")
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out, emit, tex = (tree.nodes.new("ShaderNode"+k) for k in ("OutputMaterial", "Emission", "TexImage"))
    tex.image, tex.interpolation = image, "Closest"
    tree.links.new(tex.outputs[0], emit.inputs[0])
    tree.links.new(emit.outputs[0], out.inputs[0])
    plane.materials.append(mat)
    studio.collection.objects.link(bpy.data.objects.new("plan", plane))
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", 1
    cam_obj = bpy.data.objects.new("cam", cam)
    cam_obj.location.z = 1
    studio.collection.objects.link(cam_obj)
    studio.camera = cam_obj
    path = OUT/f"{name}.exr"
    studio.render.filepath = str(path)
    bpy.ops.render.render(write_still=True, scene=studio.name)
    bpy.data.scenes.remove(studio)
    bpy.data.images.remove(image)
    result = bpy.data.images.load(str(path))
    result.colorspace_settings.name = "Non-Color"
    clean = np.empty(width*height*4, dtype=np.float32)
    result.pixels.foreach_get(clean)
    bpy.data.images.remove(result)
    path.unlink()
    return clean.reshape(height, width, 4)


def encode(pixels, name, quality=91):
    linear = np.clip(pixels[..., :3]/RANGE, 0, 1)
    srgb = np.where(linear <= .0031308, linear*12.92, 1.055*np.power(linear, 1/2.4)-.055)
    srgb += (np.random.default_rng(1).random(srgb.shape)-.5)/255     # tramage : pas de paliers dans les dégradés
    return write(name, srgb, quality)


def bake(sizes, samples=192):
    """Une lightmap par groupe (obj['lm']). sizes : { groupe: côté } ; SOL* et PLAFOND* gardent leurs proportions."""
    groups = {}
    for o in [o for o in scene.objects if o.type == "MESH" and o.get("lm")]:
        groups.setdefault(o["lm"], []).append(o)
    missing = {k for k in groups if not k.startswith("PLANTES")}-set(sizes)
    if missing:
        raise SystemExit(f"taille manquante : {missing}")
    for key, objects in groups.items():
        # noms à préfixe connu du moteur ; une seule pièce par groupe et par matière : peu d'appels de dessin
        # (meubles et feuillages : PATIO_, trop détaillés pour le calcul des trajets, qui lit leurs boîtes COL_)
        prefix = "FLOOR_" if key.startswith("SOL") else "PATIO_" if key.startswith(("OBJETS", "PLANTES")) else "WALL_"
        joined = join(prefix+key, objects)
        joined["lm"] = key
        groups[key] = joined
        if key.startswith("PLANTES"):       # feuillages : trop de feuilles pour une image, lumière portée par les sommets
            continue
        layer = joined.data.uv_layers.new(name="LM")
        joined.data.uv_layers.active = layer
        xs = [v.co for v in joined.data.vertices]
        flat = max(c.z for c in xs)-min(c.z for c in xs) < .02
        if flat or key.startswith("VOUTE"):        # voûte : vue de dessous, d'un seul tenant
            x0, x1 = min(c.x for c in xs), max(c.x for c in xs)
            y0, y1 = min(c.y for c in xs), max(c.y for c in xs)
            for loop in joined.data.loops:
                co = joined.data.vertices[loop.vertex_index].co
                layer.data[loop.index].uv = ((co.x-x0)/(x1-x0), (co.y-y0)/(y1-y0))
            side = sizes[key]
            ratio = (x1-x0)/(y1-y0)
            sizes[key] = (side, max(256, round(side/ratio/64)*64)) if ratio > 1 else (max(256, round(side*ratio/64)*64), side)
        else:
            select([joined])
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=10/sizes[key], margin_method="ADD",
                                     area_weight=0, correct_aspect=False, scale_to_bounds=False)
            bpy.ops.object.mode_set(mode="OBJECT")
            sizes[key] = (sizes[key], sizes[key])
    scene.cycles.use_denoising = False
    b = scene.render.bake
    b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
    b.margin, b.margin_type, b.use_clear = 10, "EXTEND", True
    for key, obj in groups.items():
        if key.startswith("PLANTES"):
            obj.data.color_attributes.new("LUMIERE", "FLOAT_COLOR", "POINT")
            obj.data.color_attributes.active_color_index = 0
            scene.cycles.samples = max(32, int(samples*min(1, QUALITY*1.5)))
            select([obj])
            bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS")
            light_ = np.empty(len(obj.data.vertices)*4, dtype=np.float32)
            obj.data.color_attributes[0].data.foreach_get("color", light_)
            light_ = np.clip(light_/RANGE, 0, 1)
            light_[3::4] = 1
            obj.data.color_attributes[0].data.foreach_set("color", light_)
            print("LUMIERE", key, "sommets", len(obj.data.vertices), "p50/p95", np.percentile(light_*RANGE, (50, 95)), flush=True)
            continue
        width, height = (max(256, int(v*QUALITY)) for v in sizes[key])
        image = bpy.data.images.new("LM_"+key, width, height, float_buffer=True, is_data=True)
        added = []
        for mat in {m for m in obj.data.materials if m}:
            node = mat.node_tree.nodes.new("ShaderNodeTexImage")
            node.image = image
            mat.node_tree.nodes.active = node
            added.append((mat, node))
        obj.data.uv_layers[0].active_render = True
        scene.cycles.samples = max(16, int(samples*min(1, QUALITY*1.5)))
        select([obj])
        bpy.ops.object.bake(type="DIFFUSE", uv_layer="LM")
        for mat, node in added:
            mat.node_tree.nodes.remove(node)
        raw = np.empty(width*height*4, dtype=np.float32)
        image.pixels.foreach_get(raw)
        bpy.data.images.remove(image)
        raw = raw.reshape(height, width, 4)
        raw[..., 3] = 1
        clean = denoise(raw, width, height, "LM_"+key)
        print("LUMIERE", key, width, height, "max", round(float(clean[..., :3].max()), 2), "p50/p95/p99",
              [round(float(v), 3) for v in np.percentile(clean[..., :3], (50, 95, 99))], flush=True)
        encode(clean, "LM_"+key)
    return groups


def panorama():
    """Paysage vu derrière les vitres, même codage que les lightmaps."""
    encode(sky_pixels("8k")*SKY["see"], "parc", 95)


def export(groups, gloss=None):
    """gloss : { matière: réflexion } écrit dans le GLB, relu par le moteur (sol ciré, eau)."""
    for o in [o for o in scene.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o, do_unlink=True)
    for key, obj in groups.items():
        for i, mat in enumerate(obj.data.materials):
            name = f"{mat.name.split('|')[0]}|{key}"
            obj.data.materials[i] = bpy.data.materials.get(name) or mat.copy()
            obj.data.materials[i].name = name
    for name, (color, power) in TEINTES.items():
        for mat in [m for m in bpy.data.materials if m.name.split("|")[0] == name]:
            nodes, links = mat.node_tree.nodes, mat.node_tree.links
            bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
            bsdf.inputs["Emission Color"].default_value = (*color, 1)
            bsdf.inputs["Emission Strength"].default_value = power
            links.new(bsdf.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    for mat in bpy.data.materials:      # relief et rugosité : déjà dans la lumière cuite
        if mat.use_nodes:
            for bsdf in [n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"]:
                for k in ("Normal", "Roughness", "Metallic"):
                    for link in list(bsdf.inputs[k].links):
                        mat.node_tree.links.remove(link)
                bsdf.inputs["Metallic"].default_value = 0
    path = OUT/"decor.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_cameras=True, export_lights=False,
                              export_apply=True, export_vertex_color="ACTIVE" if any(k.startswith("PLANTES") for k in groups) else "NONE", export_image_format="WEBP",
                              export_image_quality=88, export_normals=True, export_extras=False)
    blob = path.read_bytes()
    size = struct.unpack_from("<I", blob, 12)[0]
    gltf = json.loads(blob[20:20+size])
    binary = bytearray(blob[20+size+8:])
    gltf.setdefault("images", [])
    gltf.setdefault("textures", [])
    for key in [k for k in groups if not k.startswith("PLANTES")]:
        payload = (OUT/f"LM_{key}.jpg").read_bytes()
        binary += b"\0" * (-len(binary) % 4)
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(payload)})
        binary += payload
        gltf["images"].append({"name": "LM_"+key, "mimeType": "image/jpeg", "bufferView": len(gltf["bufferViews"])-1})
        gltf["textures"].append({"name": "LM_"+key, "source": len(gltf["images"])-1})
    for mat in gltf["materials"]:
        if "|" in mat["name"]:
            base, key = mat["name"].split("|")
            if mat.get("alphaMode") == "BLEND":      # feuilles découpées, jamais vitrées
                mat["alphaMode"], mat["alphaCutoff"] = "MASK", .4
            if key.startswith("PLANTES"):
                mat["extras"] = {"mimiarte_sommets": RANGE}
                continue
            mat["extras"] = {"mimiarte_lightmap": "LM_"+key, "mimiarte_lightmap_intensity": RANGE}
            shine = (gloss or {}).get(base, 0)          # nombre, ou (réflexion, ondulation) pour l'eau
            shine, ripple = shine if isinstance(shine, tuple) else (shine, 0)
            mat["extras"]["mimiarte_reflet"] = shine
            if ripple:
                mat["extras"]["mimiarte_onde"] = ripple
    binary += b"\0" * (-len(binary) % 4)
    gltf["buffers"][0]["byteLength"] = len(binary)
    chunk = json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    chunk += b" " * (-len(chunk) % 4)
    final = OUT/"salle.glb"
    final.write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28+len(chunk)+len(binary), len(chunk), 0x4E4F534A)
                      + chunk + struct.pack("<II", len(binary), 0x004E4942) + bytes(binary))
    print("GLB", final.stat().st_size, flush=True)


def finish(cameras, sizes, gloss=None, samples=192):
    if "--preview" in ARGS:
        preview(ARGS[ARGS.index("--preview")+1].split(",") if ARGS[-1] != "--preview" and not ARGS[ARGS.index("--preview")+1].startswith("--") else cameras)
    if "--bake" in ARGS:
        groups = bake(sizes, samples)
        if SKY:
            panorama()
        export(groups, gloss)
