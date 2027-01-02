"""Pavillon de chêne, version réaliste : même architecture que pavillon_chene.py, lumière du soleil et du parc
calculée par Cycles puis cuite dans des lightmaps.

blender -b -P pavillon_realiste.py -- <sortie> --assets <dossier> [--preview] [--bake]
<dossier> contient tex/ (textures Poly Haven 2k, CC0) et park_4k.hdr (ballawley_park, CC0).
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
ARGS = sys.argv[sys.argv.index("--") + 1:]
ASSETS = Path(ARGS[ARGS.index("--assets") + 1])

OUT_DIR = Path(ARGS[0])
OUT_DIR.mkdir(parents=True, exist_ok=True)


def lighten(name, target):
    """Même matière scannée, ramenée à la teinte voulue (le relief et le grain restent)."""
    image = bpy.data.images.load(str(ASSETS/"tex"/f"{name}.jpg"))
    px = np.empty(image.size[0]*image.size[1]*4, dtype=np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    px[:, :3] = np.clip(px[:, :3]/px[:, :3].mean(axis=0)*np.array(target, dtype=np.float32), 0, 1)
    image.pixels.foreach_set(px.ravel())
    image.filepath_raw = str(ASSETS/"tex"/f"{name}_clair.jpg")
    image.file_format = "JPEG"
    image.save(quality=94)


lighten("beige_wall_001_diffuse", (.885, .855, .845))      # blanc chaud de galerie
lighten("stadium_limestone_gravel_floor_diffuse", (.60, .565, .52))

# Construction de la salle : celle du script d'origine, arrêtée avant son export.
source = (HERE / "pavillon_chene.py").read_text(encoding="utf-8")
source = source.split('nav=bpy.data.objects["NAV_FLOOR"]')[0]
source = source.replace('f"{asset}_{suffix}.jpg"', 'f"{asset}_{suffix}{\'_clair\' if asset.startswith((\'beige\', \'stadium\')) and suffix == \'diffuse\' else \'\'}.jpg"')
source = source.replace('MATERIALS = Path(__file__).with_name("materials")', 'MATERIALS = ASSETS / "tex"')
exec(compile(source, "pavillon_chene.py", "exec"), globals())

SUN_AZIMUTH = math.radians(-24)    # depuis la cour, légèrement à gauche
SUN_ELEVATION = math.radians(36)   # le soleil s'arrête au pied du mur : jamais sur les toiles
HDRI_SUN_U = .612                  # position du soleil dans le panorama


def drop(prefixes):
    for obj in [o for o in scene.objects if o.name.startswith(prefixes)]:
        bpy.data.objects.remove(obj, do_unlink=True)


# Le parc photographié remplace les végétaux construits.
drop(("PATIO_Feuille", "PATIO_Graminees", "PATIO_Branche", "PATIO_Bloc", "PATIO_Gravier"))
bpy.data.objects["NAV_FLOOR"].hide_render = True
segments = 96
verts = [(0, 0, -.045)] + [(8.1*math.sin(i*math.tau/segments), 8.1*math.cos(i*math.tau/segments), -.045)
                           for i in range(segments)]
data = bpy.data.meshes.new("PATIO_Gravier")
data.from_pydata(verts, [], [(0, (i+1) % segments+1, i+1) for i in range(segments)])
uv = data.uv_layers.new()
for loop in data.loops:
    x, y, _ = verts[loop.vertex_index]
    uv.data[loop.index].uv = (x/1.9, y/1.9)
court = bpy.data.objects.new("PATIO_Gravier", data)
scene.collection.objects.link(court)
court.data.materials.append(gravel)
if court.data.polygons[0].normal.z < 0:
    court.data.flip_normals()
ring("PATIO_Bordure", 7.95, R_IN-.2, 0, math.tau, -.02, grout, steps=96)

# Corniche d'un seul tenant (les 66 segments d'origine laissaient voir leurs joints).
drop(("CEIL_Bandeau",))
steps = 132
angles = [ENDS[0]+2.24*i/steps for i in range(steps+1)]
verts = [radial(R_IN-1.015, a, z) for a in angles for z in (H-.035, H+.22)]
verts += [radial(r, a, H-.035) for a in angles for r in (R_IN-1.015, R_IN-.9)]
n = 2*(steps+1)
faces = [(2*i+2, 2*i, 2*i+1, 2*i+3) for i in range(steps)] + [(n+2*i, n+2*i+2, n+2*i+3, n+2*i+1) for i in range(steps)]
mesh("CEIL_Corniche", verts, faces, soffit)
bm = bmesh.new()
bm.from_mesh(bpy.data.objects["CEIL_Corniche"].data)
for f in bm.faces:
    c = f.calc_center_median()
    outward = f.normal.z > .5 if abs(f.normal.z) > .5 else f.normal.x*c.x+f.normal.y*c.y > 0
    if outward:
        f.normal_flip()
bm.to_mesh(bpy.data.objects["CEIL_Corniche"].data)
bm.free()

# Marches : chacune porte une seule dalle photographiée, pas toute la planche.
for o in scene.objects:
    if o.name.startswith("PATIO_Pas_calcaire"):
        left, top, right, bottom = random.choice(SLAB_SAMPLES)
        for loop in o.data.uv_layers.active.data:
            loop.uv = ((left+(right-left)*loop.uv.x)/1024, 1-(top+(bottom-top)*loop.uv.y)/1024)

# Lumière : soleil franc + ciel photographié.
sun_dir = (math.sin(SUN_AZIMUTH)*math.cos(SUN_ELEVATION)*-1, math.cos(SUN_AZIMUTH)*math.cos(SUN_ELEVATION),
           -math.sin(SUN_ELEVATION))
sun_obj = next(o for o in scene.objects if o.type == "LIGHT" and o.data.type == "SUN")
sun_obj.rotation_euler = Vector(sun_dir).to_track_quat("-Z", "Y").to_euler()
sun_obj.data.energy = 7.5
sun_obj.data.color = (1, .89, .74)
sun_obj.data.angle = math.radians(.9)
for o in scene.objects:
    if o.type == "LIGHT" and o.data.type == "SPOT":
        o.data.energy = 85
        o.data.color = (1, .88, .76)

tree = scene.world.node_tree
env = tree.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(str(ASSETS / "park_4k.hdr"))
mapping = tree.nodes.new("ShaderNodeMapping")
coords = tree.nodes.new("ShaderNodeTexCoord")
tree.links.new(coords.outputs["Generated"], mapping.inputs["Vector"])
tree.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
# Le soleil du panorama est trop bas (il frapperait les toiles) : écrêté, le nôtre le remplace.
clamp = tree.nodes.new("ShaderNodeMix")
clamp.data_type, clamp.blend_type = "RGBA", "DARKEN"
clamp.inputs[0].default_value = 1
tree.links.new(env.outputs["Color"], clamp.inputs[6])
clamp.inputs[7].default_value = (2.2, 2.2, 2.2, 1)
tree.links.new(clamp.outputs[2], tree.nodes["Background"].inputs[0])
# Blender : u = atan2(y,-x)/2pi + .5 ; on tourne le panorama pour amener son soleil sur le nôtre.
to_sun = (-sun_dir[0], -sun_dir[1])
wanted = math.atan2(to_sun[1], to_sun[0])
pano = math.pi - (HDRI_SUN_U-.5)*math.tau - math.pi
mapping.inputs["Rotation"].default_value[2] = pano - wanted
tree.nodes["Background"].inputs[1].default_value = 2.7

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
scene.view_settings.exposure = .5

camera("CAM_BAIE", radial(12.3, -.62, 1.6), radial(8.6, .1, 1.35), 55)
if "--preview" in ARGS:
    scene.cycles.samples = 128
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    for name in ("ARRIVEE", "GALERIE", "SIGNATURE", "BAIE"):
        scene.camera = bpy.data.objects["CAM_"+name]
        scene.render.filepath = str(OUT/("apercu-"+name.lower()+".png"))
        bpy.ops.render.render(write_still=True)


if "--bake" not in ARGS:
    sys.exit(0)

# ---------------------------------------------------------------- cuisson de la lumière
import json
import struct

QUALITY = float(ARGS[ARGS.index("--quality") + 1]) if "--quality" in ARGS else 1
RANGE = 6.0     # valeur la plus forte enregistrée (le reste est écrêté) ; relue par le moteur
A0, A1 = ENDS[0]-.02, ENDS[-1]+.02
R0, R1 = R_IN-1.05, R_OUT+.75


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def join(name, objects):
    select(objects)
    bpy.ops.object.convert(target="MESH")
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = name
    return obj


def meshes(test):
    return [o for o in scene.objects if o.type == "MESH" and o.name != "NAV_FLOOR" and test(o)]


def family(o):
    return o.name.split("_", 1)[0]


mat_of = lambda o: o.data.materials[0]
groups = {
    "SOL": [join("FLOOR_Dalles", meshes(lambda o: family(o) == "FLOOR" and mat_of(o) == stone))],
    "PLAFOND": [join("CEIL_Plafond", meshes(lambda o: o.name.startswith("CEIL_Plafond")))],
    "MUR": [join("WALL_Enduits", meshes(lambda o: family(o) == "WALL" and mat_of(o) == lime))],
    "COUR": [join("PATIO_Gravier", meshes(lambda o: o.name.startswith("PATIO_Gravier")))],
    "BOIS": [join(f+"_Chene", meshes(lambda o, f=f: family(o) == f and mat_of(o) == oak))
             for f in ("WALL", "CEIL", "BENCH")],
}
under = join("FLOOR_Sous_couche", meshes(lambda o: o.name.startswith("FLOOR_Sous_couche")))
done = {o for g in groups.values() for o in g} | {under}
rest = meshes(lambda o: o not in done and mat_of(o) != glass)
by_family = {}
for o in rest:
    by_family.setdefault(family(o), []).append(o)
groups["DIVERS"] = [join(f+"_Divers", objects) for f, objects in sorted(by_family.items())]

# Dos des murs, jamais visibles : ils bloquent la lumière pendant la cuisson mais ne sont pas exportés.
wall = groups["MUR"][0]
bm = bmesh.new()
bm.from_mesh(wall.data)
hidden_faces = []
for f in bm.faces:
    c, n = f.calc_center_median(), f.normal
    r, a = math.hypot(c.x, c.y), math.atan2(c.x, c.y)
    radial_n = (n.x*c.x+n.y*c.y)/r
    side = (n.x*math.cos(a)-n.y*math.sin(a))*(1 if a > 0 else -1)
    if (r > R_OUT-.3 and radial_n > .5) or (abs(a) > ENDS[-1]+.005 and side > .5) \
            or n.z > .9 or (n.z < -.9 and c.z < .05):
        hidden_faces.append(f)
back = bm.copy()
keep = {f.index for f in hidden_faces}
back.faces.ensure_lookup_table()
bmesh.ops.delete(back, geom=[f for f in back.faces if f.index not in keep], context="FACES")
bmesh.ops.delete(bm, geom=hidden_faces, context="FACES")
back_mesh = bpy.data.meshes.new("DOS")
back.to_mesh(back_mesh)
back_mesh.materials.append(lime)
bm.to_mesh(wall.data)
back_obj = bpy.data.objects.new("DOS", back_mesh)
scene.collection.objects.link(back_obj)


def light_uv(obj, project):
    layer = obj.data.uv_layers.new(name="LM")
    for loop in obj.data.loops:
        layer.data[loop.index].uv = project(obj.data.vertices[loop.vertex_index].co)


def polar(co):
    return ((math.atan2(co.x, co.y)-A0)/(A1-A0), (math.hypot(co.x, co.y)-R0)/(R1-R0))


for o in (groups["SOL"][0], groups["PLAFOND"][0], under):
    light_uv(o, polar)
light_uv(groups["COUR"][0], lambda co: (co.x/16.2+.5, co.y/16.2+.5))
SIZES = {"SOL": (8192, 2048), "PLAFOND": (4096, 1024), "MUR": (4096, 4096), "BOIS": (4096, 4096),
         "COUR": (2048, 2048), "DIVERS": (2048, 2048)}
SAMPLES = {"SOL": 256, "PLAFOND": 256, "MUR": 256, "BOIS": 192, "COUR": 128, "DIVERS": 160}
for key in ("MUR", "BOIS", "DIVERS"):
    for o in groups[key]:
        o.data.uv_layers.new(name="LM")
        o.data.uv_layers.active = o.data.uv_layers["LM"]
    select(groups[key])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=3/SIZES[key][0], margin_method="ADD",
                             area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")

scene.cycles.use_denoising = False
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False
scene.render.bake.margin = 6
scene.render.bake.margin_type = "EXTEND"
scene.render.bake.use_clear = True


def denoise(pixels, width, height, name):
    """Débruitage OIDN : l'image est posée sur un plan lumineux et rendue pixel pour pixel par Cycles."""
    studio = bpy.data.scenes.new("DEBRUITAGE")
    studio.render.engine = "CYCLES"
    studio.cycles.device = "GPU"
    studio.cycles.samples = 1
    studio.cycles.use_adaptive_sampling = False
    studio.cycles.pixel_filter_type = "BOX"
    studio.cycles.filter_width = .01
    studio.cycles.use_denoising = True
    studio.cycles.denoiser = "OPENIMAGEDENOISE"
    studio.cycles.denoising_input_passes = "RGB"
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
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        layer.data[i].uv = c
    mat = bpy.data.materials.new("lumineux")
    mat.use_nodes = True
    mat.node_tree.nodes.clear()
    out = mat.node_tree.nodes.new("ShaderNodeOutputMaterial")
    emit = mat.node_tree.nodes.new("ShaderNodeEmission")
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image, tex.interpolation = image, "Closest"
    mat.node_tree.links.new(tex.outputs[0], emit.inputs[0])
    mat.node_tree.links.new(emit.outputs[0], out.inputs[0])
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
    result = bpy.data.images.load(str(path))
    result.colorspace_settings.name = "Non-Color"
    clean = np.empty(width*height*4, dtype=np.float32)
    result.pixels.foreach_get(clean)
    return clean.reshape(height, width, 4)


def encode(pixels, width, height, name):
    linear = np.clip(pixels[..., :3]/RANGE, 0, 1)
    srgb = np.where(linear <= .0031308, linear*12.92, 1.055*np.power(linear, 1/2.4)-.055)
    srgb += (np.random.default_rng(1).random(srgb.shape)-.5)/255     # tramage : pas de paliers dans les dégradés
    rgba = np.ones((height, width, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(srgb, 0, 1)
    image = bpy.data.images.new(name, width, height, is_data=True)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(OUT/f"{name}.jpg")
    image.file_format = "JPEG"
    image.save(quality=91)


for o in scene.objects:
    if o.name == "NAV_FLOOR":
        o.hide_render = True
only = ARGS[ARGS.index("--maps") + 1].split(",") if "--maps" in ARGS else list(groups)
for key in only:
    width, height = (max(256, int(v*QUALITY)) for v in SIZES[key])
    targets = groups[key]
    select(targets)
    bpy.ops.object.duplicate()
    copies = list(bpy.context.selected_objects)
    bpy.context.view_layer.objects.active = copies[0]
    if len(copies) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.data.uv_layers.active = joined.data.uv_layers["LM"]
    for o in targets:
        o.hide_render = True
    image = bpy.data.images.new("LM_"+key, width, height, float_buffer=True, is_data=True)
    added = []
    for mat in {m for m in joined.data.materials if m}:
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        mat.node_tree.nodes.active = node
        # Les textures de matière gardent l'UV d'origine pendant la cuisson.
        added.append((mat, node))
    uv0 = joined.data.uv_layers[0]
    uv0.active_render = True
    scene.cycles.samples = max(16, int(SAMPLES[key]*min(1, QUALITY*1.5)))
    select([joined])
    bpy.ops.object.bake(type="DIFFUSE", uv_layer="LM")
    for mat, node in added:
        mat.node_tree.nodes.remove(node)
    bpy.data.objects.remove(joined, do_unlink=True)
    for o in targets:
        o.hide_render = False
    raw = np.empty(width*height*4, dtype=np.float32)
    image.pixels.foreach_get(raw)
    raw = raw.reshape(height, width, 4)
    raw[..., 3] = 1
    clean = denoise(raw, width, height, "LM_"+key)
    print("LUMIERE", key, width, height, "max", float(clean[..., :3].max()),
          "p50/p99", [round(float(v), 3) for v in np.percentile(clean[..., :3], (50, 99))], flush=True)
    encode(clean, width, height, "LM_"+key)

# Parc vu derrière les vitres : même codage de lumière que les lightmaps.
if "--parc" in ARGS:
    sky = bpy.data.images.load(str(ASSETS/"park_8k.hdr"))
    w, h = sky.size
    px = np.empty(w*h*4, dtype=np.float32)
    sky.pixels.foreach_get(px)
    px = np.minimum(px.reshape(h, w, 4), 2.2)*2.7
    encode(px, w, h, "parc")
    print("PARC rotation", mapping.inputs["Rotation"].default_value[2], flush=True)

# ---------------------------------------------------------------- export web
for o in [o for o in scene.objects if o.type == "LIGHT" or o == back_obj]:
    bpy.data.objects.remove(o, do_unlink=True)
bpy.data.objects["RENDER_PAVILLON"].name = "RENDER_REALISTE"
for key, objects in groups.items():
    for o in objects + ([under] if key == "SOL" else []):
        # un matériau par lightmap : copie dédiée (le chêne, la pierre servent à plusieurs)
        for i, mat in enumerate(o.data.materials):
            name = f"{mat.name.split('|')[0]}|{key}"
            o.data.materials[i] = bpy.data.materials.get(name) or mat.copy()
            o.data.materials[i].name = name
GLB = OUT/"decor.glb"
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format="GLB", export_cameras=True, export_lights=False,
                          export_apply=True, export_vertex_color="NONE", export_image_format="WEBP",
                          export_image_quality=86)
blob = GLB.read_bytes()
size = struct.unpack_from("<I", blob, 12)[0]
model = json.loads(blob[20:20+size])
binary = bytearray(blob[20+size+8:])
for key in groups:
    path = OUT/f"LM_{key}.jpg"
    payload = path.read_bytes()
    binary += b"\0" * (-len(binary) % 4)
    model["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(payload)})
    binary += payload
    model["images"].append({"name": "LM_"+key, "mimeType": "image/jpeg", "bufferView": len(model["bufferViews"])-1})
    model["textures"].append({"name": "LM_"+key, "source": len(model["images"])-1})
for mat in model["materials"]:
    if "|" in mat["name"]:
        mat["extras"] = {"mimiarte_lightmap": "LM_"+mat["name"].split("|")[1], "mimiarte_lightmap_intensity": RANGE}
binary += b"\0" * (-len(binary) % 4)
model["buffers"][0]["byteLength"] = len(binary)
chunk = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
chunk += b" " * (-len(chunk) % 4)
FINAL = OUT/"pavillon-realiste.glb"
FINAL.write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28+len(chunk)+len(binary), len(chunk), 0x4E4F534A)
                  + chunk + struct.pack("<II", len(binary), 0x004E4942) + bytes(binary))
import hashlib
print("GLB", FINAL.stat().st_size, hashlib.sha256(FINAL.read_bytes()).hexdigest(), flush=True)
