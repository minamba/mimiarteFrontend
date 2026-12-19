// Outils de JUGE des tests N1 v2 (écrits à part du moteur : un mutant du moteur ne les déplace pas).
// Repère three, plan XZ ; obstacles = polygones convexes [{ poly:[[x,z]…], name }] de l'index de référence.

// Distance du rayon (origine o, direction unitaire d) au premier bord d'obstacle, jusqu'à far ; { distance, name }.
export const rayDepth = (polygons, o, d, far) => {
  let best = far; let name = null;
  const ex = o[0] + d[0] * far; const ez = o[1] + d[1] * far;
  const bx0 = Math.min(o[0], ex); const bx1 = Math.max(o[0], ex); const bz0 = Math.min(o[1], ez); const bz1 = Math.max(o[1], ez);
  for (const it of polygons) {
    const b = it.box;
    if (b[2] < bx0 || b[0] > bx1 || b[3] < bz0 || b[1] > bz1) continue;
    const p = it.poly; const n = p.length;
    for (let i = 0; i < (n === 2 ? 1 : n); i += 1) {
      const a = p[i]; const c = p[(i + 1) % n];
      const sx = c[0] - a[0]; const sz = c[1] - a[1];
      const den = d[0] * sz - d[1] * sx;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((a[0] - o[0]) * sz - (a[1] - o[1]) * sx) / den;
      const u = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / den;
      if (t >= 0 && t < best && u >= 0 && u <= 1) { best = t; name = it.name; }
    }
  }
  return { distance: best, name };
};

// Distance d'un point aux obstacles (exacte, polygones convexes), jusqu'à reach.
const inside = (poly, x, z) => {
  if (poly.length < 3) return false;
  let s = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]; const b = poly[(i + 1) % poly.length];
    const o = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (o !== 0) { if (!s) s = Math.sign(o); else if (Math.sign(o) !== s) return false; }
  }
  return true;
};
export const pointDistance = (polygons, x, z, reach) => {
  let best = reach;
  for (const it of polygons) {
    const b = it.box;
    if (b[0] > x + best || b[2] < x - best || b[1] > z + best || b[3] < z - best) continue;
    if (inside(it.poly, x, z)) return 0;
    const p = it.poly; const n = p.length;
    for (let i = 0; i < n; i += 1) {
      const a = p[i]; const c = p[(i + 1) % n];
      const dx = c[0] - a[0]; const dz = c[1] - a[1]; const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
      best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
    }
  }
  return best;
};

// Grille libre de référence (cases à `radius` au moins des obstacles, selon clearanceAt(x, z)), calculée une fois.
export const freeGrid = (clearanceAt, box, { cell = 0.1, radius = 0.30 } = {}) => {
  const [x0, z0, x1, z1] = box;
  const nx = Math.ceil((x1 - x0) / cell); const nz = Math.ceil((z1 - z0) / cell);
  const free = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) free[j * nx + i] = clearanceAt(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell) >= radius ? 1 : 0;
  return { x0, z0, nx, nz, cell, free };
};

// Longueur de référence d'un plus court chemin sur la grille libre (8 voisins, sans couper les coins) : majorant du
// vrai plus court chemin (au plus +8 %). Aucun chemin → Infinity.
export const geodesic = (g, a, b) => {
  const { x0, z0, nx, nz, cell } = g;
  const free = g.free.slice();
  const idx = (p) => Math.min(nz - 1, Math.max(0, Math.floor((p[1] - z0) / cell))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((p[0] - x0) / cell)));
  const s = idx(a); const t = idx(b);
  free[s] = 1; free[t] = 1;
  const dist = new Float64Array(nx * nz).fill(Infinity); dist[s] = 0;
  const hk = [0]; const hv = [s];
  const push = (k, v) => { hk.push(k); hv.push(v); let i = hk.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
  const pop = () => { const tk = hk[0]; const tv = hv[0]; const lk = hk.pop(); const lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1; const r = l + 1; let m = i; if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } } return [tk, tv]; };
  while (hk.length) {
    const [du, u] = pop();
    if (du > dist[u]) continue;
    if (u === t) return du;
    const ui = u % nx; const uj = Math.floor(u / nx);
    for (let di = -1; di <= 1; di += 1) for (let dj = -1; dj <= 1; dj += 1) {
      if (!di && !dj) continue;
      const i = ui + di; const j = uj + dj;
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const v = j * nx + i; if (!free[v]) continue;
      if (di && dj && (!free[uj * nx + i] || !free[j * nx + ui])) continue;
      const nd = du + (di && dj ? Math.SQRT2 : 1) * cell;
      if (nd < dist[v]) { dist[v] = nd; push(nd, v); }
    }
  }
  return Infinity;
};
