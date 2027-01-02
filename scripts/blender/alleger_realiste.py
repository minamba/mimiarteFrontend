"""Allège le décor réaliste pour le web : réduit les images du GLB et le panorama (moins de mémoire, chargement court).

python alleger_realiste.py <dossier du rendu Blender> <dossier public>
"""
import hashlib
import io
import json
import struct
import sys
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = None
SRC, DST = Path(sys.argv[1]), Path(sys.argv[2])
# Largeur maximale par image ; les autres restent telles quelles.
WIDTHS = {"LM_SOL": 6144, "LM_MUR": 3072, "LM_BOIS": 2048, "LM_COUR": 1024, "LM_DIVERS": 1024, "LM_PLAFOND": 2048,
          "oak_veneer_01_nor_gl": 1024, "oak_veneer_01_rough": 1024, "beige_wall_001_nor_gl": 1024,
          "beige_wall_001_diffuse_clair": 1024, "stadium_limestone_gravel_floor_nor_gl": 1024,
          "stadium_limestone_gravel_floor_diffuse_clair": 1024, "marble_01_nor_gl": 1024, "marble_01_rough": 1024}

blob = (SRC/"pavillon-realiste.glb").read_bytes()
size = struct.unpack_from("<I", blob, 12)[0]
model = json.loads(blob[20:20+size])
old = blob[28+size:]
replaced = {}
for image in model["images"]:
    view = model["bufferViews"][image["bufferView"]]
    start = view.get("byteOffset", 0)
    picture = Image.open(io.BytesIO(old[start:start+view["byteLength"]])).convert("RGB")
    width = WIDTHS.get(image["name"])
    if width and picture.width > width:
        picture = picture.resize((width, picture.height*width//picture.width), Image.LANCZOS)
        out = io.BytesIO()
        if image["mimeType"] == "image/jpeg":
            picture.save(out, "JPEG", quality=91, subsampling=0)
        else:
            picture.save(out, "WEBP", quality=84, method=6)
        replaced[image["bufferView"]] = out.getvalue()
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
(DST/"pavillon-realiste.glb").write_bytes(glb)
park = Image.open(SRC/"parc.jpg").convert("RGB").resize((6144, 3072), Image.LANCZOS)
park.save(DST/"parc.jpg", "JPEG", quality=84, progressive=False)
print("GLB", len(glb), hashlib.sha256(glb).hexdigest(), "parc", (DST/"parc.jpg").stat().st_size)
