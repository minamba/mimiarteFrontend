// Marche du visiteur le long d'un chemin (fonctions PURES, indépendantes de la fréquence d'images).
// Profil de vitesse : accélération et freinage bornés (0,6 m/s²), vitesse max (1,0 m/s ; 1,2 m/s en visite guidée),
// ralentissement dans les virages (accélération latérale bornée), arrêt à l'arrivée. Départ à la vitesse courante
// (changement de destination en marche : pas d'à-coup).

// N1 v2 (contrôle d'Omar) : accélération TOTALE ≤ 0,6 m/s² (cercle d'adhérence : tangentielle² + latérale² ≤ 0,6²),
// latérale ≤ 0,35 m/s², cap du corps ≤ 90°/s ; un coin vif (sans arc possible) se passe à 0,05 m/s au plus.
export const WALK = Object.freeze({ speed: 1.0, tourSpeed: 1.2, accel: 0.6, lateral: 0.35, headingRate: Math.PI / 2, minCornerSpeed: 0.05 });

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Courbure horizontale en i (rad/m) : angle entre le pas entrant et le pas sortant, divisé par leur longueur moyenne.
// Un coin vif (angle d'un coup) donne une très grande courbure : la vitesse y tombe presque à zéro.
const curvature = (pts, i) => {
  if (i === 0 || i === pts.length - 1) return 0;
  const a = pts[i - 1]; const q = pts[i]; const b = pts[i + 1];
  const ax = q[0] - a[0]; const az = q[2] - a[2]; const bx = b[0] - q[0]; const bz = b[2] - q[2];
  const la = Math.hypot(ax, az); const lb = Math.hypot(bx, bz);
  if (la < 1e-6 || lb < 1e-6) return 0;
  const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb))));
  return turn < 1e-6 ? 0 : turn / ((la + lb) / 2);
};

/**
 * @param points polyligne dense (pas ≤ 5 cm) en repère three
 * @returns motion { points, cum, length, v:[], t:[], duration }
 */
export const planMotion = (points, { speed = WALK.speed, accel = WALK.accel, lateral = WALK.lateral, headingRate = WALK.headingRate, startSpeed = 0, minCornerSpeed = WALK.minCornerSpeed } = {}) => {
  const n = points.length;
  const cum = new Array(n).fill(0);
  for (let i = 1; i < n; i += 1) cum[i] = cum[i - 1] + dist3(points[i - 1], points[i]);
  const length = cum[n - 1] ?? 0;
  // Un coin compte sur ±10 cm (le plus fort des voisins) : on y arrive déjà ralenti.
  const k0 = points.map((_, i) => curvature(points, i));
  const kappa = k0.map((_, i) => { let m = 0; for (let j = i; j >= 0 && cum[i] - cum[j] <= 0.1; j -= 1) m = Math.max(m, k0[j]); for (let j = i; j < n && cum[j] - cum[i] <= 0.1; j += 1) m = Math.max(m, k0[j]); return m; });
  const limit = kappa.map((k) => (k <= 0 ? speed : Math.min(speed, Math.max(minCornerSpeed, Math.min(Math.sqrt(lateral / k), headingRate / k)))));
  // Coin vif (cap qui tourne de plus de 8° d'un échantillon à l'autre) : franchi à 0,08 m/s au plus, presque à l'arrêt.
  points.forEach((_, i) => { if (i > 0 && i < n - 1 && k0[i] * (cum[i + 1] - cum[i - 1]) / 2 > (8 * Math.PI) / 180) limit[i] = Math.min(limit[i], 0.08); });
  const v = limit.slice();
  v[0] = Math.min(Math.max(0, startSpeed), speed);
  v[n - 1] = 0;
  // Accélération tangentielle disponible = √(A² − latérale²) (cercle d'adhérence).
  const tang = (i, vi) => Math.sqrt(Math.max(0.25 * accel * accel, accel * accel - (vi * vi * kappa[i]) ** 2));
  for (let i = 1; i < n; i += 1) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * tang(i - 1, v[i - 1]) * (cum[i] - cum[i - 1])));
  for (let i = n - 2; i >= 0; i -= 1) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * tang(i + 1, v[i + 1]) * (cum[i + 1] - cum[i])));
  const t = new Array(n).fill(0);
  for (let i = 1; i < n; i += 1) {
    const ds = cum[i] - cum[i - 1];
    const vm = (v[i] + v[i - 1]) / 2;
    t[i] = t[i - 1] + (ds > 0 ? ds / Math.max(vm, 1e-3) : 0);
  }
  return { points, cum, length, v, t, duration: t[n - 1] ?? 0 };
};

const find = (arr, x) => {
  let lo = 0; let hi = arr.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (arr[mid] <= x) lo = mid; else hi = mid; }
  return lo;
};

/**
 * État au temps `time` (secondes depuis le départ) : position, abscisse s, vitesse.
 */
export const sampleMotion = (m, time) => {
  const n = m.points.length;
  if (n === 1 || time >= m.duration) return { position: m.points[n - 1].slice(), s: m.length, speed: 0, done: true };
  if (time <= 0) return { position: m.points[0].slice(), s: 0, speed: m.v[0], done: false };
  const i = find(m.t, time);
  const dt = m.t[i + 1] - m.t[i];
  // vitesse linéaire en temps sur l'intervalle : s(τ) = v0 τ + (v1 − v0) τ² / (2 dt)
  const tau = time - m.t[i];
  const v0 = m.v[i]; const v1 = m.v[i + 1];
  const ds = m.cum[i + 1] - m.cum[i];
  let local = dt > 0 ? v0 * tau + ((v1 - v0) * tau * tau) / (2 * dt) : 0;
  local = Math.max(0, Math.min(ds, local));
  const k = ds > 0 ? local / ds : 1;
  const a = m.points[i]; const b = m.points[i + 1];
  return {
    position: a.map((x, c) => x + (b[c] - x) * k),
    s: m.cum[i] + local,
    speed: dt > 0 ? v0 + ((v1 - v0) * tau) / dt : 0,
    done: false,
  };
};

// Point du chemin à l'abscisse s (bornée).
export const pointAt = (m, s) => {
  if (s <= 0) return m.points[0].slice();
  if (s >= m.length) return m.points[m.points.length - 1].slice();
  const i = find(m.cum, s);
  const ds = m.cum[i + 1] - m.cum[i];
  const k = ds > 0 ? (s - m.cum[i]) / ds : 0;
  return m.points[i].map((x, c) => x + (m.points[i + 1][c] - x) * k);
};
