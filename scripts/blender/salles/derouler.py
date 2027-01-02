"""Déroule les strates d'une salle cuite le long de ses murs : la veine ne saute plus d'une facette à l'autre.

python derouler.py <realiste.glb> <code de l'exposition> <matière> <taille de l'image, mètres>
Seule la position horizontale de l'image change ; la hauteur des couches et la lumière cuite restent.
Les lamelles noires, enfouies dans le mur voisin mais qui affleuraient d'une fraction de millimètre, sont retirées.
"""
import hashlib
import heapq
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
THIN, LONG, BLACK = .035, .3, 12          # mètres ; lumière sur 255

path, code, wanted, metres = Path(sys.argv[1]), sys.argv[2], sys.argv[3], float(sys.argv[4])
blob = bytearray(path.read_bytes())
size = struct.unpack_from("<I", blob, 12)[0]
model = json.loads(blob[20:20+size])
TYPES = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}


def read(i):
    a = model["accessors"][i]
    v = model["bufferViews"][a["bufferView"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
    start = 28+size+v.get("byteOffset", 0)+a.get("byteOffset", 0)
    return np.frombuffer(blob, TYPES[a["componentType"]], a["count"]*width, start).reshape(-1, width).copy(), start


def light(name):
    image = next(i for i in model["images"] if i.get("name") == name)
    v = model["bufferViews"][image["bufferView"]]
    start = 28+size+v.get("byteOffset", 0)
    return np.asarray(Image.open(io.BytesIO(bytes(blob[start:start+v["byteLength"]]))).convert("RGB")).max(2)


for mesh in model["meshes"]:
    for p in mesh["primitives"]:
        if "material" not in p or model["materials"][p["material"]]["name"].split("|")[0].split(".")[0] != wanted:
            continue
        P, _ = read(p["attributes"]["POSITION"])
        uv, start = read(p["attributes"]["TEXCOORD_0"])
        T, first = read(p["indices"])
        kind, T = T.dtype, T.reshape(-1, 3)
        side = np.stack([np.linalg.norm(P[T[:, (k+1) % 3]]-P[T[:, k]], axis=1) for k in range(3)], 1).max(1)
        high = np.linalg.norm(np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]), axis=1)/np.maximum(side, 1e-9)
        lm = light(model["materials"][p["material"]]["extras"]["mimiarte_lightmap"])
        spot = (read(p["attributes"]["TEXCOORD_1"])[0][T].mean(1)*lm.shape[::-1]).astype(int)
        dark = lm[np.clip(spot[:, 1], 0, lm.shape[0]-1), np.clip(spot[:, 0], 0, lm.shape[1]-1)] < BLACK
        gone = dark & (high < THIN) & (side > LONG)
        T[gone] = T[gone][:, :1]                                   # triangle réduit à un point : plus dessiné
        blob[first:first+T.size*kind.itemsize] = T.astype(kind).tobytes()
        print("lamelles enfouies retirées", int(gone.sum()), "sur", len(T))
        _, same = np.unique(np.round(P, 3), axis=0, return_inverse=True)
        same = same.ravel()
        n = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]).astype(float)
        area = np.linalg.norm(n, axis=1)
        n /= np.maximum(area, 1e-12)[:, None]
        wall = (np.abs(n[:, 1]) < .5) & (area > 1e-9)
        right = np.stack([n[:, 2], np.zeros(len(n)), -n[:, 0]], 1)
        right /= np.maximum(np.linalg.norm(right, axis=1), 1e-9)[:, None]
        edges = {}
        for t in np.flatnonzero(wall):
            for k in range(3):
                edges.setdefault(tuple(sorted((same[T[t, k]], same[T[t, (k+1) % 3]]))), []).append((t, T[t, k]))
        near = {}
        for users in edges.values():
            for t, i in users:
                for o, j in users:
                    if o != t:
                        near.setdefault(t, []).append((1-float(n[t] @ n[o]), o, j if same[j] == same[i] else None, i))
        shift, old = {}, uv[:, 0].copy()
        order = np.flatnonzero(wall)[np.argsort(-area[wall])]
        for seed in order:
            if seed in shift:
                continue
            heap = [(0., 0, int(seed), 0.)]
            turn = 0
            while heap:                                        # les arêtes douces d'abord : les coupures tombent aux angles
                _, _, t, at = heapq.heappop(heap)
                if t in shift:
                    continue
                shift[t] = at
                for bend, o, _, i in near.get(t, []):
                    if o not in shift:
                        turn += 1
                        heapq.heappush(heap, (round(bend, 5), turn, o, float(P[i] @ right[t])+at-float(P[i] @ right[o])))
        new = {}
        clash = 0
        for t, s in sorted(shift.items(), key=lambda e: -area[e[0]]):      # sommet partagé : la plus grande face décide
            for i in T[t]:
                u = (float(P[i] @ right[t])+s)/metres
                if i in new and abs(new[i]-u) > .002:
                    clash += 1
                new.setdefault(i, u)
        for i, u in new.items():
            uv[i, 0] = u
        blob[start:start+uv.nbytes] = uv.astype(np.float32).tobytes()
        print(mesh["name"], "triangles", len(shift), "sommets en conflit", clash)
path.write_bytes(blob)
registry = Path(__file__).resolve().parents[3]/"src/components/exhibition/realisticRooms.json"
known = json.loads(registry.read_text(encoding="utf-8"))
known[code] |= {"sha256": hashlib.sha256(blob).hexdigest(), "bytes": len(blob)}
registry.write_text(json.dumps(known, indent=2)+"\n", encoding="utf-8")
