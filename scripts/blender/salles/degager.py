"""Dégage le noir des parties enfouies (moulure dans le mur, pilastre contre l'enduit) dans les lightmaps d'une salle.

python degager.py <salle.glb> …      affiche l'empreinte et le poids ; realisticRooms.json est mis à jour pour les salles connues.
Une face à moitié enfouie est noire de l'autre côté du mur ; ce noir débordait d'un point sur la partie visible.
"""
import hashlib
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
BLACK, EDGE, REACH = 12, 2, 7       # noir total ; points de transition ; profondeur comblée

SIDES = ((0, 1), (0, -1), (1, 0), (-1, 0))


def moved(a, side):
    """Image décalée d'un point, bord complété par zéro."""
    out = np.zeros_like(a)
    dy, dx = side
    h, w = a.shape[:2]
    out[max(dy, 0):h+min(dy, 0), max(dx, 0):w+min(dx, 0)] = a[max(-dy, 0):h+min(-dy, 0), max(-dx, 0):w+min(-dx, 0)]
    return out


def charts(model, data, name, size):
    """Numéro de la zone (pièce de mur) de chaque point : la lumière d'un mur ne déborde jamais sur un autre."""
    kinds = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}

    def read(i):
        a = model["accessors"][i]
        v = model["bufferViews"][a["bufferView"]]
        width = {"SCALAR": 1, "VEC2": 2}[a["type"]]
        return np.frombuffer(data, kinds[a["componentType"]], a["count"]*width, v.get("byteOffset", 0)+a.get("byteOffset", 0)).reshape(-1, width)

    sheet = Image.new("I", size, 0)
    draw = ImageDraw.Draw(sheet)
    first = 1
    for mesh in model["meshes"]:
        for p in mesh["primitives"]:
            if "material" not in p or model["materials"][p["material"]].get("extras", {}).get("mimiarte_lightmap") != name:
                continue
            uv = read(p["attributes"]["TEXCOORD_1"]).astype(float)
            faces = read(p["indices"]).reshape(-1, 3).astype(int)
            _, same = np.unique(np.round(uv, 5), axis=0, return_inverse=True)
            faces = same.ravel()[faces]
            zone = np.arange(faces.max()+1)
            while True:                     # pièces reliées : le plus petit numéro gagne
                low = zone[faces].min(1)
                fresh = zone.copy()
                np.minimum.at(fresh, faces.ravel(), np.repeat(low, 3))
                fresh = fresh[fresh]
                if (fresh == zone).all():
                    break
                zone = fresh
            spot = np.zeros((faces.max()+1, 2))
            spot[same.ravel()] = uv*np.array(size)-.5
            for face in faces:
                draw.polygon([tuple(spot[i]) for i in face], fill=int(zone[face[0]])+first, outline=int(zone[face[0]])+first)
            first += len(zone)
    return np.asarray(sheet)


registry = Path(__file__).resolve().parents[3]/"src/components/exhibition/realisticRooms.json"
for path in (Path(a) for a in sys.argv[1:] if a != "--sans-registre"):
    blob = path.read_bytes()
    size = struct.unpack_from("<I", blob, 12)[0]
    model = json.loads(blob[20:20+size])
    old = blob[28+size:]
    swap = {}
    for image in model["images"]:
        if not image.get("name", "").startswith("LM_"):
            continue
        view = model["bufferViews"][image["bufferView"]]
        start = view.get("byteOffset", 0)
        px = np.asarray(Image.open(io.BytesIO(old[start:start+view["byteLength"]])).convert("RGB")).copy()
        buried = px.max(2) < BLACK
        if not buried.any() or buried.all():
            continue
        good = ~buried
        zone = charts(model, old, image["name"], (px.shape[1], px.shape[0]))
        passes = {side: (zone == 0) | (moved(zone, side) == zone) for side in SIDES}
        for _ in range(EDGE):
            good &= np.logical_and.reduce([moved(good, side) for side in SIDES])
        # le contour d'une zone (arrondi d'un point) peut déjà porter la lumière d'à côté : il n'est jamais recopié
        good &= np.logical_and.reduce([passes[side] for side in SIDES])
        # facette trop étroite (chanfrein d'un millimètre) pour avoir un intérieur : elle suit ses voisines
        inside = np.logical_and.reduce([passes[side] for side in SIDES])
        inside &= np.logical_and.reduce([moved(inside, side) for side in SIDES])
        wide = np.zeros(zone.max()+1, bool)
        wide[zone[inside]] = True
        thin = (zone > 0) & ~wide[zone]
        before_fill = good.copy()
        for _ in range(REACH):
            total = np.zeros(px.shape, np.uint16)
            count = np.zeros(px.shape[:2], np.uint8)
            for side in SIDES:
                near = moved(good, side) & (passes[side] | thin)
                total += moved(px, side)*near[..., None]
                count += near
            new = ~good & (count > 0)
            px[new] = total[new]//count[new][:, None]
            good |= new
        fill = good & ~before_fill
        out = io.BytesIO()
        if image["mimeType"] == "image/webp":
            Image.fromarray(px).save(out, "WEBP", quality=92, method=4)
        else:
            Image.fromarray(px).save(out, "JPEG", quality=91, subsampling=0)
        swap[image["bufferView"]] = out.getvalue()
        print(path.parent.name, image["name"], px.shape[:2], f"{fill.mean():.2%}")
    binary = bytearray()
    for index, view in enumerate(model["bufferViews"]):
        start = view.get("byteOffset", 0)
        payload = swap.get(index, old[start:start+view["byteLength"]])
        binary += b"\0"*(-len(binary) % 4)
        view["byteOffset"], view["byteLength"] = len(binary), len(payload)
        binary += payload
    binary += b"\0"*(-len(binary) % 4)
    model["buffers"][0]["byteLength"] = len(binary)
    chunk = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    chunk += b" "*(-len(chunk) % 4)
    glb = struct.pack("<4sIIII", b"glTF", 2, 28+len(chunk)+len(binary), len(chunk), 0x4E4F534A)+chunk \
        + struct.pack("<II", len(binary), 0x004E4942)+bytes(binary)
    path.write_bytes(glb)
    sha, before = hashlib.sha256(glb).hexdigest(), hashlib.sha256(blob).hexdigest()
    known = json.loads(registry.read_text(encoding="utf-8"))
    for entry in [] if "--sans-registre" in sys.argv else known.values():
        if entry["sha256"] == before:
            entry.update(sha256=sha, bytes=len(glb))
            registry.write_text(json.dumps(known, indent=2)+"\n", encoding="utf-8")
    print("==", path.parent.name, len(blob), "->", len(glb), sha)
