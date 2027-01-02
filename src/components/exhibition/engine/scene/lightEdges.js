// Au ras des arêtes, la lumière calculée par Cycles déborde de l'autre côté du mur : une rangée de points trop clairs
// (soleil sur le toit) ou noirs (intérieur d'une poutre), vue comme un filet. Chaque zone de la lightmap est donc lue
// un peu plus à l'intérieur : moins d'un centimètre, invisible sur la pièce.
const INSET = 1.5;   // en points de la lightmap

/** Rentre le contour de chaque zone d'éclairage (uv1). size : côté de la lightmap. Rend le nombre de sommets déplacés. */
export const insetLight = (geometry, size, inset = INSET) => {
  const { position, uv1 } = geometry.attributes;
  if (!uv1 || !size) return 0;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const ids = new Map();
  const id = Array.from({ length: uv1.count }, (_, i) => {
    const key = `${Math.round(uv1.getX(i) * size * 64)},${Math.round(uv1.getY(i) * size * 64)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  });
  const at = (i) => [uv1.getX(i) * size, uv1.getY(i) * size];
  const edges = new Map();
  for (let t = 0; t < count; t += 3) {
    const corner = [t, t + 1, t + 2].map((q) => (index ? index.getX(q) : q));
    corner.forEach((from, k) => {
      const to = corner[(k + 1) % 3];
      const [p, q] = [id[from], id[to]];
      if (p === q) return;
      const key = p < q ? p * ids.size + q : q * ids.size + p;
      edges.set(key, edges.has(key) ? null : [from, to, corner[(k + 2) % 3]]);
    });
  }
  const pushes = new Map();
  edges.forEach((edge) => {
    if (!edge) return;
    const [a, b, c] = edge.map(at);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let [x, y] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    let deep = (c[0] - a[0]) * x + (c[1] - a[1]) * y;
    if (deep < 0) { [x, y, deep] = [-x, -y, -deep]; }
    if (deep < 1e-3) return;
    const by = Math.min(inset, deep / 4);   // pièce très fine : on ne la retourne pas
    [edge[0], edge[1]].forEach((i) => {
      if (!pushes.has(id[i])) pushes.set(id[i], []);
      pushes.get(id[i]).push([x, y, by]);
    });
  });
  let moved = 0;
  for (let i = 0; i < uv1.count; i += 1) {
    const list = pushes.get(id[i]);
    if (list) {
      const [x, y, by] = list[0];
      // second bord le plus différent du premier : le coin recule le long de sa bissectrice
      const other = list.reduce((best, e) => (e[0] * x + e[1] * y < best[0] * x + best[1] * y ? e : best), list[0]);
      const reach = Math.min(by, other[2]) / Math.max(0.3, 1 + x * other[0] + y * other[1]);
      uv1.setXY(i, uv1.getX(i) + ((x + other[0]) * reach) / size, uv1.getY(i) + ((y + other[1]) * reach) / size);
      moved += 1;
    }
  }
  uv1.needsUpdate = true;
  return moved;
};

export const insetAllLight = (root) => {
  const done = new Set();
  root.traverse(({ isMesh, geometry, material }) => {
    if (!isMesh || !material?.isMeshBasicMaterial || !material.lightMap || done.has(geometry.attributes.uv1)) return;
    done.add(geometry.attributes.uv1);
    insetLight(geometry, material.lightMap.image?.width);
  });
};
