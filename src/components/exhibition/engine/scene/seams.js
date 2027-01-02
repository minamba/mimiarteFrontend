import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderChunk, Vector3 } from 'three';

// Deux pièces posées bord à bord (mur et plafond, poutre et lambris) laissent entre elles des fentes plus fines qu'un
// pixel, où l'on voyait le ciel : des pointillés blancs. Chaque bord libre reçoit une lisière qui part derrière la
// surface, avec la même image et la même lumière : la fente prend la couleur de la pièce.
const DEPTH = 0.012;
// Un sol s'arrête au nu du mur : vu de loin, un pixel sur deux passait entre les deux. Il est prolongé sous le mur.
const UNDER = 0.015;
const BELOW = 0.0005;
// L'eau d'un bassin est un peu plus basse que le pied des murs : sa rive remonte jusqu'à eux, sinon on voit dehors.
const BANK = 0.016;

/** Lisières d'une géométrie (bords portés par un seul triangle), ou null si elle est fermée. */
export const skirtGeometry = (geometry, { depth = DEPTH, under = 0, bank = 0 } = {}) => {
  const { position, uv, uv1 } = geometry.attributes;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const ids = new Map();
  const id = Array.from({ length: position.count }, (_, i) => {
    const key = `${position.getX(i)},${position.getY(i)},${position.getZ(i)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  });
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
  const free = [...edges.values()].filter(Boolean);
  if (!free.length) return null;
  const places = [];
  const maps = [];
  const lights = [];
  const order = [];
  const [a, b, c, normal, out] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const strip = (from, to, shift) => {
    const first = places.length / 3;
    places.push(...a, ...b, ...a.clone().add(shift), ...b.clone().add(shift));
    [from, to, from, to].forEach((i) => {
      if (uv) maps.push(uv.getX(i), uv.getY(i));
      if (uv1) lights.push(uv1.getX(i), uv1.getY(i));
    });
    order.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  free.forEach(([from, to, third]) => {
    a.fromBufferAttribute(position, from);
    b.fromBufferAttribute(position, to);
    c.fromBufferAttribute(position, third);
    normal.copy(b).sub(a).cross(c.sub(a));
    if (normal.lengthSq() < 1e-16) return;
    normal.normalize();
    if (under && normal.y > 0.99) {
      out.copy(b).sub(a).cross(normal).normalize().multiplyScalar(under);
      out.y -= BELOW;
      strip(from, to, out);
    }
    if (bank) strip(from, to, out.set(0, bank, 0));
    strip(from, to, normal.multiplyScalar(-depth));
  });
  const skirt = new BufferGeometry();
  skirt.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  if (uv) skirt.setAttribute('uv', new BufferAttribute(new Float32Array(maps), 2));
  if (uv1) skirt.setAttribute('uv1', new BufferAttribute(new Float32Array(lights), 2));
  skirt.setIndex(order);
  return skirt;
};

/** Ferme les fentes de toutes les pièces à lumière cuite. */
export const closeSeams = (root) => {
  const meshes = [];
  root.traverse((object) => {
    if (/^PATIO_/.test(object.name) || /^PATIO_/.test(object.parent?.name)) return;   // plantes et objets : aucun mur à fermer
    if (object.isMesh && object.visible && object.material?.isMeshBasicMaterial && object.material.lightMap) meshes.push(object);
  });
  const materials = new Map();
  meshes.forEach((mesh) => {
    const geometry = skirtGeometry(mesh.geometry, { under: /^FLOOR_/.test(mesh.name) || /^FLOOR_/.test(mesh.parent?.name) ? UNDER : 0, bank: /^Eau\|/.test(mesh.material.name) ? BANK : 0 });
    if (!geometry) return;
    if (!materials.has(mesh.material)) {
      const material = mesh.material.clone();
      material.side = DoubleSide;
      material.polygonOffset = true;   // à égalité de profondeur, la vraie pièce passe toujours devant
      material.polygonOffsetFactor = 1;
      material.polygonOffsetUnits = 8;
      materials.set(mesh.material, material);
    }
    const skirt = new Mesh(geometry, materials.get(mesh.material));
    skirt.name = 'LISIERE';
    skirt.raycast = () => {};
    mesh.add(skirt);
  });
  return materials.size;
};

// Anticrénelage : au bord d'une pièce, la lumière était lue juste à côté de sa zone dans la lightmap (liseré clair).
// « centroid » garde la lecture à l'intérieur de la pièce.
export const keepLightInside = (material) => {
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  const inside = (chunk) => ShaderChunk[chunk].replace('varying vec2 vLightMapUv;', 'centroid varying vec2 vLightMapUv;');
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <uv_pars_vertex>', inside('uv_pars_vertex'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <uv_pars_fragment>', inside('uv_pars_fragment'));
  };
  material.customProgramCacheKey = () => `${key}|mimiarte-bords-1`;
};
