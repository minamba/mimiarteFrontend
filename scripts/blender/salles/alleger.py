"""Allège une salle cuite pour le web et note son empreinte dans realisticRooms.json.

python alleger.py <dossier du rendu Blender> <dossier public> <code de l'exposition> [rotation du paysage, degrés] [--filets]
--filets : efface les traits sombres d'un ou deux points aux arêtes (pièces d'origine qui se chevauchent).
"""
import hashlib
import io
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
SRC, DST, CODE = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
TURN = float(sys.argv[4]) if len(sys.argv) > 4 else 0
THIN = "--filets" in sys.argv
# Lumière : taille de cuisson (la réduire fait baver les arêtes) ; motifs : 2048 au plus.
LIGHT, PATTERN = 4096, 2048

blob = (SRC/"salle.glb").read_bytes()
size = struct.unpack_from("<I", blob, 12)[0]
model = json.loads(blob[20:20+size])
old = blob[28+size:]
replaced = {}
memory = 0
for image in model["images"]:
    view = model["bufferViews"][image["bufferView"]]
    start = view.get("byteOffset", 0)
    picture = Image.open(io.BytesIO(old[start:start+view["byteLength"]]))
    picture = picture.convert("RGBA" if "A" in picture.getbands() else "RGB")
    light = image["name"].startswith("LM_")
    if light and THIN:
        px = np.asarray(picture).astype(np.float32)
        around = np.asarray(picture.filter(ImageFilter.MedianFilter(9))).astype(np.float32)
        dark = px.max(2) < .82*around.max(2)
        dark &= around.max(2) > 50
        px[dark] = around[dark]
        picture = Image.fromarray(px.astype(np.uint8))
        print("filets effacés", image["name"], int(dark.sum()))
    limit = LIGHT if light else PATTERN
    if max(picture.size) > limit:
        k = limit/max(picture.size)
        picture = picture.resize((round(picture.width*k), round(picture.height*k)), Image.LANCZOS)
    memory += picture.width*picture.height*4*4//3
    out = io.BytesIO()
    if light:
        picture.save(out, "JPEG", quality=90, subsampling=0)
    else:
        picture.save(out, "WEBP", quality=84, method=6)
    if out.tell() < view["byteLength"] or light and THIN:
        replaced[image["bufferView"]] = out.getvalue()
        image["mimeType"] = "image/jpeg" if light else "image/webp"
binary = bytearray()
for index, view in enumerate(model["bufferViews"]):
    start = view.get("byteOffset", 0)
    payload = replaced.get(index, old[start:start+view["byteLength"]])
    binary += b"\0" * (-len(binary) % 4)
    view["byteOffset"], view["byteLength"] = len(binary), len(payload)
    binary += payload
binary += b"\0" * (-len(binary) % 4)
model["buffers"][0]["byteLength"] = len(binary)
chunk = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
chunk += b" " * (-len(chunk) % 4)
glb = struct.pack("<4sIIII", b"glTF", 2, 28+len(chunk)+len(binary), len(chunk), 0x4E4F534A) + chunk \
    + struct.pack("<II", len(binary), 0x004E4942) + bytes(binary)
DST.mkdir(parents=True, exist_ok=True)
(DST/"realiste.glb").write_bytes(glb)
entry = {"sha256": hashlib.sha256(glb).hexdigest(), "bytes": len(glb)}
if (SRC/"parc.jpg").exists():
    park = Image.open(SRC/"parc.jpg").convert("RGB").resize((6144, 3072), Image.LANCZOS)
    park.save(DST/"parc.jpg", "JPEG", quality=84, progressive=False)
    entry["parkRotation"] = round(-math.radians(TURN), 4) + 0.0
registry = Path(__file__).resolve().parents[3]/"src/components/exhibition/realisticRooms.json"
known = json.loads(registry.read_text(encoding="utf-8"))
known[CODE] = entry
registry.write_text(json.dumps(dict(sorted(known.items())), indent=2)+"\n", encoding="utf-8")
print("GLB", len(glb), "mémoire textures", memory//2**20, "Mo", entry)
