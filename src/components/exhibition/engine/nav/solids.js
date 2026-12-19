// Obstacles d'un décor pour la marche du visiteur (fonctions PURES, sans React ni rendu). Repère three : Y vers le haut.
//
// Visiteur = capsule verticale de rayon r (0,30 m) entre BOTTOM (0,15 m, au-dessus d'une marche) et TOP (2,0 m).
// Un triangle solide est coupé à cette tranche de hauteur puis projeté au sol (plan XZ) : on obtient un polygone
// convexe 2D. La distance horizontale entre le visiteur et ce polygone est alors EXACTE (pas d'échantillonnage).
// Un sol à moins de 0,15 m disparaît à la coupe ; un plafond au-dessus de 2,0 m aussi.
//
// Règle des solides (plan v2.3, § 3) : LISTE BLANCHE des non-solides ; tout autre maillage est un solide
// (WALL, COL, BENCH, FRAME, EXT, CEIL bas, et tout préfixe inconnu ou nom absent).

export const CAPSULE = Object.freeze({ radius: 0.30, bottom: 0.15, top: 2.0 });

export const NON_SOLID = /^(FLOOR_|NAV_|CEIL_|ART_|LABEL_|CAM_|NAVPT_|VIEW_|SKY_|L_|PATIO_)/;
const NAMED = /^[A-Z][A-Z0-9]*_/;

// Nom qui décide : le premier nom à préfixe (MAJUSCULES_) en remontant de l'objet vers la racine.
export const decidingName = (object) => {
  for (let o = object; o; o = o.parent) if (o.name && NAMED.test(o.name)) return o.name;
  return '';
};

// CEIL_ est non solide parce qu'il est au-dessus de 2,2 m : la coupe à 2,0 m le retire de toute façon. S'il descend
// sous 2,0 m, il n'est pas retiré par la coupe, mais la liste blanche le déclare non solide (règle du plan).
export const isSolidName = (name, nonSolid = NON_SOLID) => !nonSolid.test(name ?? '');

// ---------------------------------------------------------------- géométrie 2D (x, z)

const clipBelow = (poly, h) => clipPlane(poly, (p) => h - p[1]);   // garde y ≤ h
const clipAbove = (poly, h) => clipPlane(poly, (p) => p[1] - h);   // garde y ≥ h

// Sutherland-Hodgman sur un plan horizontal : side(p) ≥ 0 = gardé.
function clipPlane(poly, side) {
  const out = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    const sa = side(a); const sb = side(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

// Enveloppe convexe (chaîne monotone) ; un polygone dégénéré (mur vertical vu de dessus) reste un segment.
export const convexHull = (points) => {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const lower = []; const upper = [];
  pts.forEach((p) => { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); });
  [...pts].reverse().forEach((p) => { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); });
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  return hull.length ? hull : [pts[0], pts[pts.length - 1]];
};

/**
 * Triangle 3D (trois points [x,y,z]) → polygone 2D [[x,z]…] de sa partie entre bottom et top, ou null.
 */
export const sliceTriangle = (a, b, c, { bottom = CAPSULE.bottom, top = CAPSULE.top } = {}) => {
  let poly = clipAbove([a, b, c], bottom);
  if (poly.length) poly = clipBelow(poly, top);
  if (!poly.length) return null;
  return convexHull(poly.map((p) => [p[0], p[2]]));
};

const segPointDist2 = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax; const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t - px; const z = az + dz * t - pz;
  return x * x + z * z;
};

const orient = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);

const segmentsCross = (a, b, c, d) => {
  const o1 = orient(a[0], a[1], b[0], b[1], c[0], c[1]);
  const o2 = orient(a[0], a[1], b[0], b[1], d[0], d[1]);
  const o3 = orient(c[0], c[1], d[0], d[1], a[0], a[1]);
  const o4 = orient(c[0], c[1], d[0], d[1], b[0], b[1]);
  return ((o1 > 0) !== (o2 > 0)) && ((o3 > 0) !== (o4 > 0)) && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0;
};

const insideConvex = (poly, x, z) => {
  if (poly.length < 3) return false;
  let sign = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    const o = orient(a[0], a[1], b[0], b[1], x, z);
    if (o !== 0) { if (sign === 0) sign = Math.sign(o); else if (Math.sign(o) !== sign) return false; }
  }
  return true;
};

// Distance 2D d'un point à un polygone convexe (0 dedans).
export const pointPolygonDistance = (poly, x, z) => {
  if (insideConvex(poly, x, z)) return 0;
  if (poly.length === 1) return Math.hypot(poly[0][0] - x, poly[0][1] - z);
  let best = Infinity;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    best = Math.min(best, segPointDist2(x, z, a[0], a[1], b[0], b[1]));
  }
  return Math.sqrt(best);
};

// Distance 2D d'un segment [p, q] à un polygone convexe (0 s'ils se coupent).
export const segmentPolygonDistance = (poly, p, q) => {
  if (insideConvex(poly, p[0], p[1]) || insideConvex(poly, q[0], q[1])) return 0;
  let best = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i += 1) {
    const a = poly[i]; const b = poly[(i + 1) % n];
    if (n > 1 && segmentsCross(p, q, a, b)) return 0;
    best = Math.min(best,
      segPointDist2(a[0], a[1], p[0], p[1], q[0], q[1]),
      segPointDist2(p[0], p[1], a[0], a[1], b[0], b[1]),
      segPointDist2(q[0], q[1], a[0], a[1], b[0], b[1]));
  }
  return Math.sqrt(best);
};

// ---------------------------------------------------------------- index des obstacles (grille 2D)

/**
 * @param polygons [{ poly:[[x,z]…], name }]
 * @returns index { cell, cells:Map, polygons, count }
 */
export const buildObstacleIndex = (polygons, cell = 1) => {
  const cells = new Map();
  const items = polygons.map((p) => {
    const xs = p.poly.map((v) => v[0]); const zs = p.poly.map((v) => v[1]);
    return { ...p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  });
  items.forEach((it, k) => {
    const [x0, z0, x1, z1] = it.box;
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i += 1) {
      for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j += 1) {
        const key = `${i},${j}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(k);
      }
    }
  });
  return { cell, cells, polygons: items, count: items.length };
};

const candidates = (index, x0, z0, x1, z1) => {
  const out = new Set();
  const { cell, cells } = index;
  for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i += 1) {
    for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j += 1) {
      const list = cells.get(`${i},${j}`);
      if (list) list.forEach((k) => out.add(k));
    }
  }
  return out;
};

/**
 * Plus petite distance horizontale entre le segment [p, q] (points [x, z]) et les obstacles, cherchée jusqu'à `reach`.
 * @returns {{ distance:number, name:string|null }} (distance = reach si rien de plus proche)
 */
// Cases de la grille à moins de `reach` du segment (parcours le long du segment, pas tout son rectangle englobant).
const cellsAlong = (index, p, q, reach) => {
  const out = new Set();
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = Math.max(1, Math.ceil(L / (index.cell / 2)));
  for (let s = 0; s <= n; s += 1) {
    const x = p[0] + ((q[0] - p[0]) * s) / n; const z = p[1] + ((q[1] - p[1]) * s) / n;
    const pad = reach + index.cell / 2;
    candidates(index, x - pad, z - pad, x + pad, z + pad).forEach((k) => out.add(k));
  }
  return out;
};

// Distance minimale ; `stopBelow` : on s'arrête dès qu'un obstacle est plus près (réponse oui / non plus rapide).
export const segmentClearance = (index, p, q, reach = 1, stopBelow = -1) => {
  let best = reach; let name = null;
  const x0 = Math.min(p[0], q[0]) - reach; const x1 = Math.max(p[0], q[0]) + reach;
  const z0 = Math.min(p[1], q[1]) - reach; const z1 = Math.max(p[1], q[1]) + reach;
  // perpendiculaire au segment : rejet rapide des boîtes trop loin de la droite
  const dx = q[0] - p[0]; const dz = q[1] - p[1]; const L = Math.hypot(dx, dz) || 1;
  const nx = -dz / L; const nz = dx / L; const c0 = nx * p[0] + nz * p[1];
  for (const k of cellsAlong(index, p, q, reach)) {
    const it = index.polygons[k];
    const [bx0, bz0, bx1, bz1] = it.box;
    if (bx1 < x0 || bx0 > x1 || bz1 < z0 || bz0 > z1) continue;
    const e1 = nx * bx0 + nz * bz0 - c0; const e2 = nx * bx1 + nz * bz0 - c0; const e3 = nx * bx0 + nz * bz1 - c0; const e4 = nx * bx1 + nz * bz1 - c0;
    if (Math.min(e1, e2, e3, e4) > best || Math.max(e1, e2, e3, e4) < -best) continue;
    const d = segmentPolygonDistance(it.poly, p, q);
    if (d < best) { best = d; name = it.name; if (best < stopBelow) break; }
  }
  return { distance: best, name };
};

export const pointClearance = (index, p, reach = 1) => segmentClearance(index, p, p, reach);

export const segmentClear = (index, p, q, radius = CAPSULE.radius) => segmentClearance(index, p, q, radius + 0.01, radius).distance >= radius;

// ---------------------------------------------------------------- triangles d'une scène three

/**
 * Triangles solides d'une scène three (monde) → polygones de la tranche de la capsule.
 * @param root Object3D (gltf.scene) ; nonSolid = liste blanche (modifiable en test : mutant « banc ignoré »)
 */
export const solidPolygonsFromObject3D = (root, { nonSolid = NON_SOLID, bottom = CAPSULE.bottom, top = CAPSULE.top } = {}) => {
  const out = [];
  if (!root) return out;
  root.updateMatrixWorld(true);
  const v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const name = decidingName(o);
    if (!isSolidName(name, nonSolid)) return;
    const pos = o.geometry.attributes.position;
    const idx = o.geometry.index;
    const e = o.matrixWorld.elements;
    const count = idx ? idx.count : pos.count;
    const world = (k, t) => {
      const x = pos.getX(k); const y = pos.getY(k); const z = pos.getZ(k);
      t[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
      t[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      t[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    };
    for (let i = 0; i + 2 < count; i += 3) {
      for (let c = 0; c < 3; c += 1) world(idx ? idx.getX(i + c) : i + c, v[c]);
      const lo = Math.min(v[0][1], v[1][1], v[2][1]); const hi = Math.max(v[0][1], v[1][1], v[2][1]);
      if (hi < bottom || lo > top) continue;
      const poly = sliceTriangle(v[0].slice(), v[1].slice(), v[2].slice(), { bottom, top });
      if (poly && poly.length) out.push({ poly, name });
    }
  });
  return out;
};
