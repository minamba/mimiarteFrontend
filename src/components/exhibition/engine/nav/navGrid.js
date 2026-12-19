import { buildObstacleIndex, pointClearance, segmentClear, decidingName, CAPSULE } from './solids';

// Grille de marche d'un décor (fonctions PURES, N1 v2) : chemins au MILIEU des passages et sans détour.
//
// Zone de marche = sol NAV_* du GLB (sans NAV_* : pas de grille, graphe de N1), découpée en
// cases de 15 cm. Chaque case garde sa distance au solide le plus proche (même index d'obstacles que la capsule).
// Coût d'un pas = longueur × (1 + poids × gêne), gêne = 0 à `comfort` (0,6 m) du mur ou plus, 1 au contact de la
// capsule (0,30 m) : le chemin le moins coûteux passe au milieu des ouvertures quand la place existe, sans grand détour.
// Champ de coût calculé une fois par destination (Dijkstra depuis la destination, mis en cache) : un trajet depuis
// n'importe où (même en marche) se lit en descendant le champ, puis se tend (raccourcis vérifiés à la capsule, sans
// se rapprocher des murs plus que la grille). Toute arête rendue est vérifiée par la capsule exacte (rayon ≥ 0,30 m).

export const GRID = Object.freeze({ cell: 0.15, comfort: 0.6, weight: 4, floorMaxY: 0.5, snap: 0.6 });

// Sol de marche : triangles des maillages NAV_* (zone de marche du contrat GLB), à moins de 0,5 m de haut. Un décor sans
// NAV_* garde le graphe des points de passage de N1 (aucune grille).
export const floorPolygonsFromObject3D = (root, { maxY = GRID.floorMaxY } = {}) => {
  if (!root) return [];
  root.updateMatrixWorld(true);
  const collect = (re) => {
    const out = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || !re.test(decidingName(o))) return;
      const pos = o.geometry.attributes.position; const idx = o.geometry.index; const e = o.matrixWorld.elements;
      const count = idx ? idx.count : pos.count;
      const w = (k) => { const x = pos.getX(k); const y = pos.getY(k); const z = pos.getZ(k);
        return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
      for (let i = 0; i + 2 < count; i += 3) {
        const t = [0, 1, 2].map((c) => w(idx ? idx.getX(i + c) : i + c));
        if (Math.max(t[0][1], t[1][1], t[2][1]) > maxY) continue;
        out.push({ poly: t.map((p) => [p[0], p[2]]), name: decidingName(o) });
      }
    });
    return out;
  };
  return collect(/^NAV_/);
};

/**
 * @param index index des obstacles (solids.buildObstacleIndex)
 * @param floor polygones du sol (floorPolygonsFromObject3D) ; vide = tout le rectangle `bounds`
 * @param bounds [x0, z0, x1, z1] ; par défaut l'étendue du sol
 */
export const buildGrid = (index, floor = [], { bounds = null, cell = GRID.cell, comfort = GRID.comfort, radius = CAPSULE.radius, weight = GRID.weight } = {}) => {
  let box = bounds;
  if (!box && floor.length) {
    box = [Infinity, Infinity, -Infinity, -Infinity];
    floor.forEach(({ poly }) => poly.forEach(([x, z]) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z); }));
  }
  if (!box) return null;
  const floorIndex = floor.length ? buildObstacleIndex(floor, 1) : null;
  const nx = Math.max(1, Math.ceil((box[2] - box[0]) / cell)); const nz = Math.max(1, Math.ceil((box[3] - box[1]) / cell));
  const clear = new Float32Array(nx * nz).fill(-1);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const p = [box[0] + (i + 0.5) * cell, box[1] + (j + 0.5) * cell];
      if (floorIndex && pointClearance(floorIndex, p, 0.01).distance > 0) continue;   // hors de la zone de marche
      const d = pointClearance(index, p, comfort + 0.05).distance;
      if (d >= radius + 0.02) clear[j * nx + i] = d;
    }
  }
  return { x0: box[0], z0: box[1], cell, nx, nz, clear, comfort, radius, weight, fields: new Map() };
};

const TRIM = 0.8;

/**
 * Segment [p, q] (points [x, z]) praticable ET au large : la capsule passe partout (radius) et, hors des `trimA` premiers
 * et `trimB` derniers mètres, le segment reste à `wide` au moins de tout solide.
 */
export const roomyClear = (index, p, q, wide, { trimA = 0, trimB = 0, radius = CAPSULE.radius } = {}) => {
  if (!segmentClear(index, p, q, radius)) return false;
  if (wide <= radius) return true;
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const ta = Math.min(trimA, L / 2); const tb = Math.min(trimB, L / 2);
  if (L - ta - tb < 1e-6) return true;
  const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  return segmentClear(index, [p[0] + u[0] * ta, p[1] + u[1] * ta], [q[0] - u[0] * tb, q[1] - u[1] * tb], wide);
};

const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Gêne d'un pas entre deux cases libres (0 loin des murs, 1 au contact de la capsule).
const stepCost = (g, a, b, len) => {
  const c = Math.min(g.clear[a], g.clear[b]);
  const pen = Math.max(0, Math.min(1, (g.comfort - c) / (g.comfort - g.radius)));
  return len * (1 + g.weight * pen);
};

// Tas binaire minimal (clé = coût).
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) { const { k, v } = this; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; } }
  pop() { const { k, v } = this; const top = v[0]; const lk = k.pop(); const lv = v.pop();
    if (k.length) { k[0] = lk; v[0] = lv; let i = 0;
      for (;;) { const l = 2 * i + 1; const r = l + 1; let m = i;
        if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; } }
    return top; }
  get size() { return this.k.length; }
}

const cellCenter = (g, c) => [g.x0 + ((c % g.nx) + 0.5) * g.cell, g.z0 + (Math.floor(c / g.nx) + 0.5) * g.cell];

// Cases libres proches d'un point (rayon `snap`), reliées à lui par la capsule ; triées par distance.
const snapCells = (g, index, p) => {
  const out = [];
  const r = Math.ceil(GRID.snap / g.cell);
  const ci = Math.floor((p[0] - g.x0) / g.cell); const cj = Math.floor((p[1] - g.z0) / g.cell);
  for (let j = cj - r; j <= cj + r; j += 1) {
    for (let i = ci - r; i <= ci + r; i += 1) {
      if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
      const c = j * g.nx + i; if (g.clear[c] < 0) continue;
      const q = cellCenter(g, c); const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d <= GRID.snap) out.push([c, d]);
    }
  }
  out.sort((a, b) => a[1] - b[1]);
  return out.filter(([c]) => segmentClear(index, p, cellCenter(g, c), g.radius)).slice(0, 6);
};

// Champ de coût vers une destination (Dijkstra depuis ses cases d'accès), mis en cache par destination.
const fieldTo = (g, index, to) => {
  const key = `${to[0].toFixed(3)},${to[1].toFixed(3)}`;
  if (g.fields.has(key)) return g.fields.get(key);
  const n = g.nx * g.nz;
  const dist = new Float64Array(n).fill(Infinity); const next = new Int32Array(n).fill(-1);
  const heap = new Heap();
  snapCells(g, index, to).forEach(([c, d]) => { if (d < dist[c]) { dist[c] = d; next[c] = -2; heap.push(d, c); } });
  while (heap.size) {
    const u = heap.pop();
    const ui = u % g.nx; const uj = Math.floor(u / g.nx);
    NEIGH.forEach(([di, dj]) => {
      const i = ui + di; const j = uj + dj;
      if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return;
      const v = j * g.nx + i; if (g.clear[v] < 0) return;
      if (di && dj && (g.clear[uj * g.nx + i] < 0 || g.clear[j * g.nx + ui] < 0)) return;   // pas de coin coupé
      const nd = dist[u] + stepCost(g, u, v, (di && dj ? Math.SQRT2 : 1) * g.cell);
      if (nd < dist[v]) { dist[v] = nd; next[v] = u; heap.push(nd, v); }
    });
  }
  const f = { dist, next };
  if (g.fields.size >= 32) g.fields.delete(g.fields.keys().next().value);
  g.fields.set(key, f);
  return f;
};

/**
 * Chemin sur la grille de `from` à `to` (positions three [x, y, z]), tendu et vérifié à la capsule.
 * @returns number[][] | null (null : pas de passage sur la grille ; l'appelant se replie sur le graphe)
 */
export const gridRoute = (g, index, from, to) => {
  if (!g) return null;
  const a = [from[0], from[2]]; const b = [to[0], to[2]];
  const f = fieldTo(g, index, b);
  const starts = snapCells(g, index, a).filter(([c]) => Number.isFinite(f.dist[c]));
  if (!starts.length) return null;
  let c = starts.reduce((best, s) => (s[1] + f.dist[s[0]] < best[1] + f.dist[best[0]] ? s : best))[0];
  const pts = [a]; const clr = [pointClearance(index, a, g.comfort + 0.05).distance];
  for (let guard = 0; c >= 0 && guard < g.nx * g.nz; guard += 1) { pts.push(cellCenter(g, c)); clr.push(g.clear[c]); c = f.next[c]; }
  pts.push(b); clr.push(pointClearance(index, b, g.comfort + 0.05).distance);
  // Tension : du point d'ancrage, la case la plus lointaine qu'on rejoint en ligne droite SANS passer plus près des murs
  // que le chemin de la grille entre les deux (rayon = min(comfort, dégagement minimal des cases), ≥ capsule). Près d'un
  // bout du trajet (vue collée à un banc, par ex.), seuls les 0,8 premiers / derniers mètres peuvent être plus près.
  const last = pts.length - 1;
  const radiusFor = (i, j) => { let m = g.comfort; for (let k = Math.max(i, 1); k <= Math.min(j, last - 1); k += 1) m = Math.min(m, clr[k]); return Math.max(g.radius, Math.min(g.comfort, m) - 0.03); };
  const ok = (i, j) => roomyClear(index, pts[i], pts[j], radiusFor(i, j), { trimA: i === 0 ? TRIM : 0, trimB: j === last ? TRIM : 0, radius: g.radius });
  const out = [a]; let i = 0;
  while (i < pts.length - 1) {
    let lo = i + 1; let hi = pts.length - 1;
    if (!ok(i, lo)) { if (!segmentClear(index, pts[i], pts[lo], g.radius)) return null; }
    else if (ok(i, hi)) lo = hi;
    else { while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(i, mid)) lo = mid; else hi = mid; } }
    out.push(pts[lo]); i = lo;
  }
  return out.map((p, k) => [p[0], k === 0 ? from[1] : k === out.length - 1 ? to[1] : from[1] + ((to[1] - from[1]) * k) / (out.length - 1), p[1]]);
};

/** Dégagement de la grille en un point (outil des tests et du banc). */
export const gridClearanceAt = (g, x, z) => {
  const i = Math.floor((x - g.x0) / g.cell); const j = Math.floor((z - g.z0) / g.cell);
  return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? -1 : g.clear[j * g.nx + i];
};
