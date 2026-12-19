import { CAPSULE, segmentClear, segmentClearance } from './solids';
import { gridRoute, roomyClear } from './navGrid';

// Graphe des points de passage d'un décor et recherche de chemin (fonctions PURES). Repère three, mètres.
//
// Nœuds : caméras CAM_* à hauteur des yeux (|y − eyeHeight| ≤ 0,30 m ; les vues plongeantes ou assises, comme
// CAM_PLONGEE ou CAM_98_FINAL à 1,20 m, ne sont jamais des points de passage) + NAVPT_* du GLB s'il y en a.
// Arête : la capsule (r = 0,30 m, de 0,15 à 2,0 m) suit le segment sans toucher aucun solide.
// Départ et arrivée ne sont jamais « le nœud le plus proche » : ils sont raccordés aux nœuds qu'ils voient,
// raccord vérifié par la même capsule. Aucun chemin → null (le visiteur reste sur place, jamais de ligne droite).

export const NAV_DEFAULTS = Object.freeze({ radius: CAPSULE.radius, eyeTolerance: 0.30, sampleStep: 0.05 });

const xz = (p) => [p[0], p[2]];
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const distXZ = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export const clearPath = (index, a, b, radius = NAV_DEFAULTS.radius) => segmentClear(index, xz(a), xz(b), radius);

/**
 * Points de passage : caméras (repère du JSON, Z vers le haut) à hauteur des yeux, puis NAVPT_* (nœuds three).
 * @returns [{ id, position:[x,y,z] }] en repère three
 */
export const waypoints = ({ cameras = [], nodes = [], eyeHeight = 1.65, eyeTolerance = NAV_DEFAULTS.eyeTolerance } = {}) => {
  const out = [];
  cameras.forEach((c) => {
    if (!c?.position || !/^CAM_/.test(c.id ?? '')) return;
    const p = [c.position.x, c.position.z ?? 0, -c.position.y];
    if (Math.abs(p[1] - eyeHeight) <= eyeTolerance) out.push({ id: c.id, position: p });
  });
  nodes.forEach((n) => {
    if (!/^NAVPT_/.test(n?.name ?? '')) return;
    out.push({ id: n.name, position: [n.position[0], eyeHeight, n.position[2]] });
  });
  return out.filter((w, i, all) => all.findIndex((v) => v.id === w.id) === i);
};

/**
 * Points de raccord automatiques autour d'un point mal relié (ex. une caméra à 0,39 m derrière un banc, qui ne voit aucun
 * autre point) : couronnes de 0,8 à 2,5 m, 16 directions ; gardés s'ils sont à `clearance` au moins de tout
 * solide ET reliés au point par la capsule. Dérivés de la géométrie seule (ni config ni GLB à retoucher).
 */
export const RING = Object.freeze({ radii: [0.8, 1.2, 1.6, 2.0, 2.5], directions: 16, clearance: 0.40 });
export const ringPoints = (index, center, { radius = NAV_DEFAULTS.radius, ring = RING } = {}) => {
  const out = [];
  ring.radii.forEach((r) => {
    for (let k = 0; k < ring.directions; k += 1) {
      const a = (2 * Math.PI * k) / ring.directions;
      const p = [center[0] + r * Math.cos(a), center[1], center[2] + r * Math.sin(a)];
      if (segmentClearance(index, xz(p), xz(p), ring.clearance + 0.01).distance < ring.clearance) continue;
      if (clearPath(index, center, p, radius)) out.push(p);
    }
  });
  return out;
};

/**
 * Graphe : arête entre deux points si la capsule passe (poids = longueur horizontale). Un point relié à moins de
 * deux autres reçoit des points de raccord automatiques (AUTO_<id>_<k>).
 */
export const buildGraph = (base, index, radius = NAV_DEFAULTS.radius, { auto = true } = {}) => {
  const linked = (pts) => pts.map((a, i) => pts.filter((b, j) => j !== i && clearPath(index, a.position, b.position, radius)).length);
  let points = base;
  if (auto) {
    const deg = linked(base);
    const extra = [];
    base.forEach((w, i) => {
      if (deg[i] >= 2) return;
      ringPoints(index, w.position, { radius }).forEach((p, k) => extra.push({ id: `AUTO_${w.id}_${k}`, position: p, auto: true }));
    });
    points = [...base, ...extra];
  }
  const adj = points.map(() => []);
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      if (clearPath(index, points[i].position, points[j].position, radius)) {
        const w = distXZ(points[i].position, points[j].position);
        adj[i].push([j, w]); adj[j].push([i, w]);
      }
    }
  }
  return { points, adj, index, radius };
};

// Dijkstra entre deux points QUELCONQUES : raccordés aux nœuds qu'ils voient (capsule vérifiée).
const dijkstra = (graph, from, to) => {
  const { points, adj, index, radius } = graph;
  const n = points.length;
  const S = n; const T = n + 1;
  // Raccords d'un point aux nœuds qu'il voit ; mis en cache pour les points fixes (vues), pas pour la position courante.
  graph.links ??= new Map();
  const near = (p) => {
    const key = p.join(',');
    if (graph.links.has(key)) return graph.links.get(key);
    const l = points.map((w, i) => (clearPath(index, p, w.position, radius) ? [i, distXZ(p, w.position)] : null)).filter(Boolean);
    if (graph.links.size < 256) graph.links.set(key, l);
    return l;
  };
  const fromLinks = near(from);
  const toLinks = new Map(near(to).map(([i, w]) => [i, w]));
  const dist = new Array(n + 2).fill(Infinity); const prev = new Array(n + 2).fill(-1); const done = new Array(n + 2).fill(false);
  dist[S] = 0;
  for (;;) {
    let u = -1;
    for (let k = 0; k < n + 2; k += 1) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k;
    if (u < 0 || u === T) break;
    done[u] = true;
    const edges = u === S ? fromLinks : adj[u];
    edges.forEach(([v, w]) => { if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } });
    if (u !== S && toLinks.has(u) && dist[u] + toLinks.get(u) < dist[T]) { dist[T] = dist[u] + toLinks.get(u); prev[T] = u; }
  }
  if (dist[T] === Infinity) return null;
  const chain = [];
  for (let k = prev[T]; k !== S; k = prev[k]) chain.unshift(k);
  return chain;
};

/**
 * Chemin praticable de `from` à `to` (positions three), en passant dans l'ordre par `via` (positions, étapes de
 * passage de la visite guidée). Segment direct propre → [from, to] ; sinon par les points de passage.
 * @returns {{ points:number[][], ids:string[] }|null}
 */
export const findRoute = (graph, from, to, { via = [] } = {}) => {
  const stops = [from, ...via.filter(Boolean), to];
  const pts = [from]; const ids = ['départ'];
  for (let k = 0; k + 1 < stops.length; k += 1) {
    const a = stops[k]; const b = stops[k + 1];
    if (dist3(a, b) < 1e-6) continue;
    const g = graph.grid;
    // N1 v2 : avec une grille (sol NAV_*), la ligne droite n'est gardée que si elle reste à 0,57 m des solides hors de ses
    // 0,8 premiers et derniers mètres ; sinon chemin de la grille (milieu des passages) ; à défaut, graphe de N1.
    const grid = g && !roomyClear(graph.index, xz(a), xz(b), g.comfort - 0.03, { trimA: 0.8, trimB: 0.8, radius: graph.radius })
      ? gridRoute(g, graph.index, a, b) : null;
    if (grid) {
      grid.slice(1, -1).forEach((p) => { pts.push(p); ids.push('grille'); });
    } else if (!clearPath(graph.index, a, b, graph.radius)) {
      const chain = dijkstra(graph, a, b);
      if (!chain) return null;
      chain.forEach((i) => { pts.push(graph.points[i].position); ids.push(graph.points[i].id); });
    }
    pts.push(b); ids.push(k + 1 === stops.length - 1 ? 'arrivée' : 'étape');
  }
  // Doublons consécutifs (un nœud qui est aussi l'arrivée) retirés.
  const outP = []; const outI = [];
  pts.forEach((p, i) => { if (!outP.length || dist3(outP[outP.length - 1], p) > 1e-6) { outP.push(p); outI.push(ids[i]); } });
  return { points: outP, ids: outI };
};

/**
 * Aucun chemin : point de passage accessible depuis `from` le plus proche de la destination (proposé au visiteur).
 */
export const nearestReachable = (graph, from, dest) => {
  const { points, adj, index, radius } = graph;
  const seen = new Set(); const queue = [];
  points.forEach((w, i) => { if (clearPath(index, from, w.position, radius)) { seen.add(i); queue.push(i); } });
  while (queue.length) { const u = queue.shift(); adj[u].forEach(([v]) => { if (!seen.has(v)) { seen.add(v); queue.push(v); } }); }
  let best = null;
  seen.forEach((i) => { if (!best || distXZ(points[i].position, dest) < distXZ(best.position, dest)) best = points[i]; });
  return best;
};

// ---------------------------------------------------------------- lissage re-vérifié

// Catmull-Rom centripète (alpha = 0,5) entre p1 et p2, t de 0 à 1.
const catmull = (p0, p1, p2, p3, t) => {
  const tj = (ti, a, b) => ti + Math.max(1e-6, dist3(a, b) ** 0.5);
  const t0 = 0; const t1 = tj(t0, p0, p1); const t2 = tj(t1, p1, p2); const t3 = tj(t2, p2, p3);
  const u = t1 + (t2 - t1) * t;
  const lerp = (a, b, ta, tb) => a.map((v, k) => ((tb - u) / (tb - ta)) * v + ((u - ta) / (tb - ta)) * b[k]);
  const A1 = lerp(p0, p1, t0, t1); const A2 = lerp(p1, p2, t1, t2); const A3 = lerp(p2, p3, t2, t3);
  const B1 = lerp(A1, A2, t0, t2); const B2 = lerp(A2, A3, t1, t3);
  return lerp(B1, B2, t1, t2);
};

// Polyligne redécoupée en pas de `step` mètres au plus (points d'origine conservés).
export const densify = (points, step = NAV_DEFAULTS.sampleStep) => densifyWithNodes(points, step).points;

// Même découpage, avec l'indice de chaque point d'origine dans le résultat.
const densifyWithNodes = (points, step) => {
  const out = [points[0]]; const nodes = [0];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]; const b = points[i];
    const n = Math.max(1, Math.ceil(dist3(a, b) / step));
    for (let k = 1; k <= n; k += 1) out.push(k === n ? b.slice() : a.map((v, c) => v + ((b[c] - v) * k) / n));
    nodes.push(out.length - 1);
  }
  return { points: out, nodes };
};

/**
 * Chemin lissé (échantillons ≤ step), puis RE-VÉRIFIÉ contre la capsule ; si un échantillon touche un solide,
 * repli sur la polyligne brute (déjà vérifiée arête par arête). verify = false : mutant de test seulement.
 * @returns {{ points:number[][], nodes:number[], smoothed:boolean }} (nodes = indice de chaque point du chemin brut)
 */
export const smoothRoute = (points, index, { radius = NAV_DEFAULTS.radius, step = NAV_DEFAULTS.sampleStep, verify = true } = {}) => {
  const raw = () => ({ ...densifyWithNodes(points, step), smoothed: false });
  if (points.length < 3) return raw();
  const ext = [points[0], ...points, points[points.length - 1]];
  const out = [points[0]]; const nodes = [0];
  for (let i = 1; i + 2 < ext.length; i += 1) {
    const n = Math.max(1, Math.ceil((dist3(ext[i], ext[i + 1]) * 1.2) / step));
    for (let k = 1; k <= n; k += 1) out.push(k === n ? ext[i + 1].slice() : catmull(ext[i - 1], ext[i], ext[i + 1], ext[i + 2], k / n));
    nodes.push(out.length - 1);
  }
  // Pas garanti ≤ step (la courbe peut être plus longue que sa corde) : redécoupe linéaire des échantillons.
  const fine = densifyWithNodes(out, step);
  const result = { points: fine.points, nodes: nodes.map((k) => fine.nodes[k]), smoothed: true };
  if (!verify) return result;
  for (let i = 1; i < fine.points.length; i += 1) {
    if (!segmentClear(index, xz(fine.points[i - 1]), xz(fine.points[i]), radius)) return raw();
  }
  return result;
};

/**
 * Plus petite distance horizontale aux solides le long d'une polyligne (contrôle des tests et du banc).
 */
export const pathClearance = (index, points, reach = 1) => {
  let best = { distance: reach, name: null, at: 0 };
  for (let i = 1; i < points.length; i += 1) {
    const c = segmentClearance(index, xz(points[i - 1]), xz(points[i]), reach);
    if (c.distance < best.distance) best = { ...c, at: i / (points.length - 1) };
  }
  return best;
};

/**
 * Chemin suivi (N1 v2, contrôle d'Omar) : chaque coin de la polyligne est arrondi par un arc de cercle tangent aux deux
 * segments, du plus grand rayon (1,5 m → 0,1 m) dont l'arc passe la capsule ; on garde de préférence un rayon qui ne
 * rapproche pas le chemin des murs (jusqu'au confort de la grille). Les droites restantes sont des morceaux de segments
 * déjà vérifiés : tout le chemin reste à 0,30 m au moins. Une étape de la visite (ids « étape ») est frôlée à 4 cm au plus.
 * Un coin qu'aucun arc ne passe reste vif : la marche y ralentit presque à l'arrêt (motion.js).
 * @returns {{ points:number[][], nodes:number[], smoothed:boolean }}
 */
const RADII = [1.5, 1.0, 0.7, 0.5, 0.35, 0.25, 0.15, 0.1];
export const refineRoute = (points, graph, ids = []) => {
  const step = NAV_DEFAULTS.sampleStep;
  if (points.length < 3) return { ...densifyWithNodes(points, step), smoothed: false };
  const { index, radius } = graph;
  const wide = graph.grid ? graph.grid.comfort - 0.03 : radius;
  const corners = points.map(() => null);
  const room = [];   // longueur encore libre au début / à la fin de chaque segment
  for (let k = 0; k + 1 < points.length; k += 1) room.push(distXZ(points[k], points[k + 1]) / 2);
  for (let k = 1; k + 1 < points.length; k += 1) {
    const P = points[k]; const A = points[k - 1]; const B = points[k + 1];
    const u = [A[0] - P[0], A[2] - P[2]]; const v = [B[0] - P[0], B[2] - P[2]];
    const lu = Math.hypot(u[0], u[1]); const lv = Math.hypot(v[0], v[1]);
    if (lu < 1e-6 || lv < 1e-6) continue;
    u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv;
    const inner = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));   // angle intérieur du coin
    if (Math.PI - inner < 1e-3) continue;                                               // tout droit
    const half = inner / 2;
    const segOk = Math.min(pathClearance(index, [A, P], wide + 0.05).distance, pathClearance(index, [P, B], wide + 0.05).distance);
    const want = Math.max(radius, Math.min(wide, segOk - 0.01));
    const fixed = ids[k] === 'étape';
    let pick = null;
    for (const pass of [want, radius]) {
      for (const r of RADII) {
        const d = r / Math.tan(half);                          // distance du coin aux points de tangence
        if (d > room[k - 1] || d > room[k]) continue;
        if (fixed && r * (1 / Math.sin(half) - 1) > 0.04) continue;
        const arc = filletArc(P, u, v, d, r, half, step);
        if (pathClearance(index, arc, pass + 0.01).distance >= pass) { pick = { d, arc }; break; }
      }
      if (pick || pass === radius) break;
    }
    if (!pick) continue;
    corners[k] = pick; room[k - 1] -= pick.d; room[k] -= pick.d;
  }
  const out = [points[0]]; const nodes = [0];
  for (let k = 1; k < points.length; k += 1) {
    const P = points[k];
    if (corners[k]) {
      densifyWithNodes([out[out.length - 1], corners[k].arc[0]], step).points.slice(1).forEach((q) => out.push(q));
      corners[k].arc.slice(1).forEach((q, j, arr) => { out.push(q); if (j === Math.floor(arr.length / 2)) nodes.push(out.length - 1); });
    } else {
      densifyWithNodes([out[out.length - 1], P], step).points.slice(1).forEach((q) => out.push(q));
      nodes.push(out.length - 1);
    }
  }
  return { points: out, nodes, smoothed: corners.some(Boolean) };
};

// Arc tangent en P (u, v : directions unitaires vers les points voisins), tangence à d du coin, rayon r ; hauteur
// interpolée. Échantillons ≤ step.
const filletArc = (P, u, v, d, r, half, step) => {
  const T1 = [P[0] + u[0] * d, P[2] + u[1] * d]; const T2 = [P[0] + v[0] * d, P[2] + v[1] * d];
  const bis = [u[0] + v[0], u[1] + v[1]]; const lb = Math.hypot(bis[0], bis[1]);
  const C = [P[0] + (bis[0] / lb) * (r / Math.sin(half)), P[2] + (bis[1] / lb) * (r / Math.sin(half))];
  const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]);
  let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const n = Math.max(2, Math.ceil((Math.abs(da) * r) / step));
  return Array.from({ length: n + 1 }, (_, j) => { const a = a1 + (da * j) / n; return [C[0] + r * Math.cos(a), P[1], C[1] + r * Math.sin(a)]; });
};
