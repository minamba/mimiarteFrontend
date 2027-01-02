import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Raycaster, ShaderMaterial, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Projecteurs de musée. Les salles cuites ne contiennent qu'un tube et une pastille lumineuse par spot : ils sont
// retirés, et un projecteur détaillé prend leur place, tourné vers la même œuvre.
const LENS = /^Lentille\|/;
const LENS_AT = 0.07125;   // distance entre l'axe du projecteur et sa pastille (track_spot, commun.py)
const UP = new Vector3(0, 1, 0);

// Pièces séparées d'une géométrie : listes de sommets reliés par des triangles.
const islands = (geometry) => {
  const { position } = geometry.attributes;
  const ids = new Map();
  const parent = [];
  const find = (i) => { let r = i; while (parent[r] !== r) { parent[r] = parent[parent[r]]; r = parent[r]; } return r; };
  const spot = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    if (!ids.has(key)) { ids.set(key, parent.length); parent.push(parent.length); }
    return ids.get(key);
  });
  const index = geometry.index?.array ?? spot.map((_, i) => i);
  for (let t = 0; t < index.length; t += 3) {
    parent[find(spot[index[t + 1]])] = find(spot[index[t]]);
    parent[find(spot[index[t + 2]])] = find(spot[index[t]]);
  }
  const groups = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const root = find(spot[index[t]]);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push([index[t], index[t + 1], index[t + 2]]);
  }
  return [...groups.values()];
};

/** Position et direction de chaque spot, relues sur les pastilles lumineuses. */
export const readSpots = (mesh) => islands(mesh.geometry).map((triangles) => {
  const { position } = mesh.geometry.attributes;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  // les deux faces du disque sont les plus grandes surfaces de même direction : leur normale est l'axe
  const axes = [];
  const box = { min: new Vector3(Infinity, Infinity, Infinity), max: new Vector3(-Infinity, -Infinity, -Infinity) };
  triangles.forEach((triangle) => {
    [a, b, c].forEach((p, k) => {
      p.fromBufferAttribute(position, triangle[k]).applyMatrix4(mesh.matrixWorld);
      box.min.min(p);
      box.max.max(p);
    });
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const area = normal.length();
    if (area < 1e-10) return;
    normal.divideScalar(area);
    if (normal.y > 0) normal.negate();
    const same = axes.find((axis) => axis.normal.dot(normal) > 0.999);
    if (same) same.area += area; else axes.push({ normal, area });
  });
  const aim = axes.sort((p, q) => q.area - p.area)[0].normal;
  const lens = box.min.add(box.max).multiplyScalar(0.5);
  return { aim, place: lens.addScaledVector(aim, -LENS_AT) };
});

// Retire les triangles entièrement contenus dans l'ancien spot (corps, tige, pastille).
const removeNear = (mesh, spots, reach = 0.118) => {
  const { position } = mesh.geometry.attributes;
  const near = new Uint8Array(position.count);
  const p = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const at = spots.findIndex(({ place }) => place.distanceTo(p) < reach);
    near[i] = at + 1;
  }
  const index = mesh.geometry.index?.array ?? Array.from({ length: position.count }, (_, i) => i);
  const kept = [];
  for (let t = 0; t < index.length; t += 3) {
    if (!(near[index[t]] && near[index[t]] === near[index[t + 1]] && near[index[t]] === near[index[t + 2]])) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  const removed = (index.length - kept.length) / 3;
  if (removed) mesh.geometry.setIndex(kept);
  return removed;
};

const paint = (geometry, color) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  const colors = new Float32Array(flat.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  flat.setAttribute('color', new BufferAttribute(colors, 3));
  return flat;
};

// Pièce tournée autour de l'axe du projecteur : une facette nette par segment du profil [rayon, avancée].
const turned = (profile, color, steps = 40) => profile.slice(1).map((end, i) => {
  const ring = new LatheGeometry([new Vector2(...profile[i]), new Vector2(...end)], steps);
  return paint(ring.rotateX(Math.PI / 2), Array.isArray(color) ? color[i] : color);
});

const bodyProfile = () => {
  const fins = [0, 1, 2, 3, 4].flatMap((k) => {
    const y = -0.079 + k * 0.0066;
    return [[0.0308, y], [0.0308, y + 0.0026], [0.0245, y + 0.0032], [0.0245, y + 0.006]];
  });
  return [[0, -0.085], [0.027, -0.085], [0.0296, -0.0835], [0.0308, -0.081], ...fins,
    [0.0312, -0.0455], [0.0322, -0.0445], [0.0322, 0.0615], [0.0314, 0.0622], [0.0306, 0.0624], [0.0306, 0.0642],   // joint creux avant la bague
    [0.0338, 0.0644], [0.0348, 0.0654], [0.0348, 0.0762], [0.034, 0.0774], [0.0322, 0.0778], [0.0308, 0.0768]];
};

// Intérieur : collier noir à gradins contre l'éblouissement, réflecteur, puis LED.
const warm = (k) => new Color(1, 0.8, 0.55).multiplyScalar(k);
const innerProfile = () => {
  const profile = [[0.0308, 0.0768]];
  const colors = [];
  for (let k = 0; k < 6; k += 1) {
    const r = 0.0308 - k * 0.0013;
    const y = 0.0768 - k * 0.0062;
    profile.push([r, y - 0.0062], [r - 0.0013, y - 0.0062]);
    colors.push(warm(0.02 + 0.014 * k * k), warm(0.07 + 0.045 * k * k));   // le dessus des gradins prend la lumière
  }
  [[0.0195, 0.033, 2.2], [0.015, 0.026, 4], [0.0115, 0.0215, 7], [0, 0.0212, 14]].forEach(([r, y, k]) => { profile.push([r, y]); colors.push(warm(k)); });
  return [profile, colors];
};

const box = (w, h, d, x, y, z, color) => paint(new BoxGeometry(w, h, d).translate(x, y, z), color);
const rod = (radius, height, color, steps = 20) => paint(new CylinderGeometry(radius, radius, height, steps), color);

/** Un projecteur complet, posé dans la salle. drop : distance entre son axe et le plafond (ou le rail). */
export const buildSpot = ({ place, aim, drop, rail, color }) => {
  const steel = new Color(0.42, 0.41, 0.4);
  const metal = new Color(color.r, color.g, color.b);
  const cable = new Color(0.012, 0.012, 0.013);
  const flat = new Vector3(aim.x, 0, aim.z);
  if (flat.lengthSq() < 1e-6) flat.set(0, 0, 1);
  flat.normalize();
  const side = new Vector3().crossVectors(UP, flat);
  const head = new Matrix4().makeBasis(side, new Vector3().crossVectors(aim, side), aim).setPosition(place);
  const stand = new Matrix4().makeBasis(side, UP, flat).setPosition(place);
  const arch = Math.min(0.08, drop - 0.03);
  const mount = rail ? 0.028 : 0.018;
  const stem = Math.max(0.004, drop - mount - arch);

  const body = turned(bodyProfile(), metal);
  body.push(box(0.012, 0.0006, 0.03, 0, 0.0323, 0.02, steel.clone().multiplyScalar(0.35)));   // plaque signalétique
  body.forEach((part) => part.applyMatrix4(head));
  const frame = [
    box(0.0028, arch + 0.008, 0.016, -0.0385, arch / 2 - 0.004, 0, metal),
    box(0.0028, arch + 0.008, 0.016, 0.0385, arch / 2 - 0.004, 0, metal),
    box(0.0798, 0.0028, 0.016, 0, arch, 0, metal),
    rod(0.0095, 0.006, metal).rotateZ(Math.PI / 2).translate(0.0428, 0, 0),   // molettes de réglage
    rod(0.0095, 0.006, metal).rotateZ(Math.PI / 2).translate(-0.0428, 0, 0),
    rod(0.0042, 0.0022, steel, 6).rotateZ(Math.PI / 2).translate(0.0464, 0, 0),
    rod(0.0042, 0.0022, steel, 6).rotateZ(Math.PI / 2).translate(-0.0464, 0, 0),
    rod(0.0095, 0.006, steel).translate(0, arch + 0.0042, 0),
    rod(0.0058, stem, metal).translate(0, arch + stem / 2, 0),
  ];
  if (rail) {   // adaptateur clipsé dans le rail
    frame.push(box(0.112, mount - 0.006, 0.03, 0, drop - mount / 2 - 0.003, 0, metal), box(0.106, 0.007, 0.024, 0, drop - 0.0035, 0, metal),
      box(0.016, 0.005, 0.006, 0.036, drop - mount * 0.6, 0.0175, steel));
  } else {   // rosace vissée au plafond
    const rose = [[0.0001, drop - mount], [0.036, drop - mount], [0.0405, drop - mount + 0.0016], [0.043, drop - mount + 0.005], [0.043, drop]];
    rose.slice(1).forEach((end, i) => frame.push(paint(new LatheGeometry([new Vector2(...rose[i]), new Vector2(...end)], 40), metal)));
    [-1, 1].forEach((s) => frame.push(rod(0.0032, 0.0016, steel, 12).translate(s * 0.026, drop - mount - 0.0006, 0)));
  }
  frame.forEach((part) => part.applyMatrix4(stand));
  const back = place.clone().addScaledVector(aim, -0.083);
  const top = place.clone().addScaledVector(UP, drop - mount).addScaledVector(flat, -0.012);
  const loop = back.clone().addScaledVector(aim, -0.022).addScaledVector(flat, -0.012);
  const wire = paint(new TubeGeometry(new CatmullRomCurve3([back, loop, loop.clone().lerp(top, 0.6).addScaledVector(flat, -0.012), top]), 20, 0.0024, 8), cable);
  const inner = turned(...innerProfile());
  inner.forEach((part) => part.applyMatrix4(head));
  return { metal: [...body, ...frame, wire], inner };
};

// Éblouissement : halo doux qui n'apparaît que lorsqu'on regarde la lampe de face.
const createGlare = (spots) => {
  const centers = [];
  const aims = [];
  const corners = [];
  const order = [];
  spots.forEach(({ place, aim }, i) => {
    const front = place.clone().addScaledVector(aim, 0.05);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((corner) => { centers.push(...front); aims.push(...aim); corners.push(...corner); });
    order.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(centers), 3));
  geometry.setAttribute('aim', new BufferAttribute(new Float32Array(aims), 3));
  geometry.setAttribute('corner', new BufferAttribute(new Float32Array(corners), 2));
  geometry.setIndex(order);
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aim; attribute vec2 corner;
      varying vec2 vCorner; varying float vFacing;
      void main() {
        vec3 toEye = normalize( cameraPosition - position );
        float facing = max( dot( toEye, aim ), 0.0 );
        vFacing = smoothstep( 0.35, 1.0, facing );
        vCorner = corner;
        vec4 view = viewMatrix * vec4( position + toEye * 0.05, 1.0 );
        view.xy += corner * ( 0.05 + 0.17 * vFacing );
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec2 vCorner; varying float vFacing;
      void main() {
        float away = length( vCorner );
        float glow = pow( max( 1.0 - away, 0.0 ), 3.0 ) * 0.5 + exp( - away * away * 40.0 ) * 0.5;
        gl_FragColor = vec4( vec3( 1.0, 0.8, 0.56 ) * glow * vFacing, 1.0 );
      }`,
  });
  return new Mesh(geometry, material);
};

// Spots ronds posés au plafond (pavillon) : bague, collier noir, réflecteur et LED au lieu de trois pastilles plates.
const FLUSH = /^Lentille des spots\|/;
const FLUSH_PARTS = /^(Bague|Fond|Lentille) des spots\|/;
const buildFlush = (center) => {
  const ring = new Color(0.3, 0.28, 0.24);
  const profile = [[0.054, 0.02], [0.054, -0.004], [0.0526, -0.0062], [0.0455, -0.0062], [0.0445, -0.0048]];
  const inside = [[0.0445, -0.0048], [0.042, 0.001], [0.0385, 0.001], [0.0365, 0.006], [0.031, 0.006], [0.021, 0.013], [0.013, 0.015], [0.0001, 0.015]];
  const glow = [0.05, 0.16, 0.1, 0.35, 1.4, 4, 12].map(warm);
  const place = (part) => part.rotateX(Math.PI).translate(center.x, center.y, center.z);
  const under = (points) => points.map(([r, y]) => [r, -y]);   // turned() avance vers le bas une fois retourné
  const lathe = (points, color) => points.slice(1).map((end, i) => place(paint(
    new LatheGeometry([new Vector2(...points[i]), new Vector2(...end)], 48), Array.isArray(color) ? color[i] : color)));
  return { metal: lathe(under(profile), ring), inner: lathe(under(inside), glow) };
};

/** Remplace les spots simplifiés d'une salle cuite. Rend leur nombre. */
export const installSpots = (root) => {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((object) => { if (object.isMesh && object.visible && object.material?.isMeshBasicMaterial) meshes.push(object); });
  const lenses = meshes.filter((mesh) => LENS.test(mesh.material.name));
  const spots = lenses.flatMap((lens) => {
    const found = readSpots(lens);
    const group = lens.material.name.split('|')[1];
    lens.visible = false;
    meshes.filter((mesh) => mesh !== lens && mesh.material.lightMap && mesh.material.name.split('|')[1] === group).forEach((mesh) => {
      if (removeNear(mesh, found)) found.color = mesh.material.color;
    });
    return found.map((spot) => ({ ...spot, color: found.color ?? new Color(0.014, 0.014, 0.016) }));
  });
  const flush = meshes.filter((mesh) => FLUSH.test(mesh.material.name)).flatMap(readSpots).map(({ place, aim }) => place.addScaledVector(aim, LENS_AT));
  meshes.forEach((mesh) => { if (FLUSH_PARTS.test(mesh.material.name)) mesh.visible = false; });
  if (!spots.length && !flush.length) return 0;
  const solid = meshes.filter((mesh) => mesh.visible && mesh.material.lightMap);
  const ray = new Raycaster();
  ray.far = 0.7;
  const parts = spots.map((spot) => {
    ray.set(spot.place, UP);
    const hit = ray.intersectObjects(solid, false).find(({ distance }) => distance > 0.06);
    return buildSpot({ ...spot, drop: hit?.distance ?? 0.16, rail: /Graphite|Acier/.test(hit?.object.material.name ?? '') });
  });
  parts.push(...flush.map(buildFlush));
  const add = (geometry, material, name) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.raycast = () => {};
    root.add(mesh);
    return mesh;
  };
  add(mergeGeometries(parts.flatMap(({ metal }) => metal)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), 'PROJECTEURS');
  add(mergeGeometries(parts.flatMap(({ inner }) => inner)), new MeshBasicMaterial({ vertexColors: true }), 'PROJECTEURS_LED');
  const glare = createGlare([...spots, ...flush.map((place) => ({ place, aim: new Vector3(0, -1, 0) }))]);
  glare.name = 'PROJECTEURS_HALO';
  glare.raycast = () => {};
  glare.renderOrder = 3;
  root.add(glare);
  return parts.length;
};
