"""Render reusable, art-free cube faces and their metric anchors from the approved pavilion study."""
import json
import math
import struct
import sys
import zlib
from pathlib import Path

import bpy
from mathutils import Vector

output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
output.mkdir(parents=True, exist_ok=True)
render_output = output / "hd" if "--hd" in sys.argv else output
render_output.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
camera = scene.camera
overview_position = camera.location.copy()
forward = camera.rotation_euler.to_quaternion() @ Vector((0, 0, -1))
overview_yaw = math.degrees(math.atan2(forward.x, forward.y))

# Catalogue images and their frames are added live by the viewer.
for obj in list(scene.objects):
    if obj.type != "MESH":
        continue
    for mat in obj.data.materials:
        if mat and (mat.name.startswith("Cadre graphite") or
                    mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image and
                    n.image.name.lower().endswith(".webp") for n in mat.node_tree.nodes)):
            bpy.data.objects.remove(obj, do_unlink=True)
            break

prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
except TypeError:
    scene.cycles.device = "CPU"
scene.render.engine = "CYCLES"
scene.cycles.samples = 40
scene.cycles.use_denoising = True
scene.render.use_persistent_data = True
scene.render.resolution_x = scene.render.resolution_y = 2304 if "--hd" in sys.argv else 1280
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 94
scene.view_settings.exposure = 0.65
# Raking daylight enters from the courtyard along the curved exhibition wall.
sun = scene.objects["L_Soleil"]
sun.rotation_euler = Vector((-.55, 1, -.60)).to_track_quat("-Z", "Y").to_euler()
sun.data.energy = 4.2
sun.data.angle = math.radians(.65)
camera.data.type = "PERSP"
camera.data.sensor_fit = "HORIZONTAL"
camera.data.lens = camera.data.sensor_width / 2
slots = []
stations = [("corridor", overview_position, overview_yaw)]
for name in ("SIGNATURE", "03", "06", "02", "07", "04", "08", "01", "09"):
    anchor = scene.objects["ART_" + name].location
    a = math.atan2(anchor.x, anchor.y)
    direction = Vector((math.sin(a), math.cos(a), 0))
    point = anchor - direction * 2.85
    point.z = 1.57
    slots.append({"position": list(anchor), "angle": math.degrees(a)})
    stations.append((name.lower(), point, math.degrees(a)))
def mask_png(path, rows):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    size = len(rows)
    header = struct.pack(">IIBBBBB", size, size, 8, 4, 0, 0, 0)
    data = b"".join(b"\0" + bytes(v for alpha in row for v in (255, alpha)) for row in rows)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(data)) + chunk(b"IEND", b""))


graph = bpy.context.evaluated_depsgraph_get()
def visible(origin, target):
    ray = target - origin
    heading = ray.normalized()
    for _ in range(32):
        hit, point, _, _, obj, _ = scene.ray_cast(graph, origin, heading, distance=(target - origin).length - .04)
        if not hit:
            return 255
        mat = obj.active_material
        if not (obj.hide_render or mat and mat.name.startswith("Vitrage clair")):
            return 0
        origin = point + heading * .02
        if (target - origin).dot(heading) <= .04:
            return 255
    return 0


manifest = {"slots": slots, "stations": []}
for name, pos, yaw in stations:
    masks = []
    for i, slot in enumerate(slots):
        angle = math.radians(slot["angle"])
        along = Vector((math.cos(angle), -math.sin(angle), 0))
        centre = Vector(slot["position"])
        size = 64
        rows = [[visible(pos, centre + along * (1.94 * ((x+.5)/size-.5)) +
                         Vector((0, 0, 1.74 * (.5-(y+.5)/size)))) for x in range(size)] for y in range(size)]
        values = {v for row in rows for v in row}
        if len(values) == 1:
            masks.append("visible" if 255 in values else "hidden")
        else:
            filename = f"{name}-mask-{i}.png"
            mask_png(output / filename, rows)
            masks.append(filename)
    manifest["stations"].append({"id": name, "position": list(pos), "yaw": yaw, "masks": masks})
layout_path = Path(__file__).resolve().parents[2] / "src/components/exhibition/hybrid/layout.json"
layout_path.write_text(json.dumps(manifest, indent=2) + "\n")
if "--save-source" in sys.argv:
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_name("hybrid-pavilion.blend")), compress=True)
if "--layout-only" in sys.argv:
    sys.exit(0)
for name, pos, yaw in stations:
    camera.location = pos
    for face, horizontal, vertical in (("front", 0, 0), ("right", 90, 0), ("back", 180, 0),
                                       ("left", -90, 0), ("up", 0, 90), ("down", 0, -90)):
        camera.rotation_euler = (math.radians(90 + vertical), 0, -math.radians(yaw + horizontal))
        scene.render.filepath = str(render_output / f"{name}-{face}.webp")
        bpy.ops.render.render(write_still=True)
