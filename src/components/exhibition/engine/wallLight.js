import { LAMP_COLOR, lampAt, lampFor, lampPower } from './pictureLamps';
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from 'three';

// Lumière reçue par une toile : celle que Cycles a calculée sur le mur, à l'endroit exact de la toile (faisceau du
// spot, soleil, pénombre). Relue une fois dans les lightmaps au chargement ; aucun coût pendant la visite.

export const LIGHT_GRID = 96;   // un point tous les 1 à 2 cm : l'ombre d'un montant de fenêtre reste lisible sur la toile
const LUMA = [0.2126, 0.7152, 0.0722];
const luma = (r, g, b) => r * LUMA[0] + g * LUMA[1] + b * LUMA[2];
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

// Seule la zone utile de la lightmap est relue, en pleine définition : { x, y, width, height, data, full }.
const readPixels = (texture, [u0, v0, u1, v1]) => {
  try {
    const { image } = texture;
    const x = Math.max(0, Math.floor(u0 * image.width) - 1);
    const y = Math.max(0, Math.floor(v0 * image.height) - 1);
    const width = Math.min(image.width, Math.ceil(u1 * image.width) + 2) - x;
    const height = Math.min(image.height, Math.ceil(v1 * image.height) + 2) - y;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    return { x, y, width, height, data: ctx.getImageData(0, 0, width, height).data, full: [image.width, image.height] };
  } catch {
    return null;   // image illisible : lumière uniforme
  }
};

const texel = (image, u, v) => {
  const x = Math.min(image.width - 1, Math.max(0, Math.floor(u * image.full[0]) - image.x));
  const y = Math.min(image.height - 1, Math.max(0, Math.floor(v * image.full[1]) - image.y));
  const at = (y * image.width + x) * 4;
  return [0, 1, 2].map((k) => toLinear(image.data[at + k] / 255));
};

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();

/**
 * Lumière du mur derrière la toile, sur une grille LIGHT_GRID² (ligne 0 = bas de la toile).
 * @param place { center, right, normal : Vector3 (repère three) ; width, height : étendue lue, en mètres }
 * @returns Float32Array RGB, ou null si aucun mur à lumière cuite n'est derrière la toile
 */
export const sampleWallLight = (root, { center, right, normal, width, height }, read = readPixels) => {
  const n = LIGHT_GRID;
  const light = new Float32Array(n * n * 3);
  const depth = new Float32Array(n * n).fill(Infinity);
  const found = new Array(n * n);   // [matériau, u, v] du mur visible en chaque point
  root.updateMatrixWorld?.(true);
  const project = (p) => {
    p.sub(center);
    const x = p.dot(right);
    const y = p.y;
    const z = -p.dot(normal);   // distance derrière la toile
    return p.set((x / width + 0.5) * n - 0.5, (y / height + 0.5) * n - 0.5, z);
  };
  root.traverse((object) => {
    const material = object.material;
    const geometry = object.geometry;
    if (!object.isMesh || !object.visible || !material?.lightMap || !geometry?.attributes.uv1) return;
    const { position, uv1 } = geometry.attributes;
    const index = geometry.index;
    const count = index ? index.count : position.count;
    for (let t = 0; t < count; t += 3) {
      const [i, j, k] = [t, t + 1, t + 2].map((q) => (index ? index.getX(q) : q));
      project(a.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
      project(b.fromBufferAttribute(position, j).applyMatrix4(object.matrixWorld));
      project(c.fromBufferAttribute(position, k).applyMatrix4(object.matrixWorld));
      const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
      const x1 = Math.min(n - 1, Math.floor(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
      const y1 = Math.min(n - 1, Math.floor(Math.max(a.y, b.y, c.y)));
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if (x0 > x1 || y0 > y1 || area <= 1e-6) continue;   // hors de la toile, de profil ou vu de dos
      if (Math.min(a.z, b.z, c.z) > 0.5 || Math.max(a.z, b.z, c.z) < -0.02) continue;
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const wb = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area;
          const wc = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
          const wa = 1 - wb - wc;
          const z = wa * a.z + wb * b.z + wc * c.z;
          const cell = y * n + x;
          if (Math.min(wa, wb, wc) < -1e-4 || z < -0.02 || z > 0.5 || z >= depth[cell]) continue;
          depth[cell] = z;
          found[cell] = [material, wa * uv1.getX(i) + wb * uv1.getX(j) + wc * uv1.getX(k), wa * uv1.getY(i) + wb * uv1.getY(j) + wc * uv1.getY(k)];
        }
      }
    }
  });
  const boxes = new Map();
  found.forEach(([{ lightMap }, u, v]) => {
    const box = boxes.get(lightMap) ?? [1, 1, 0, 0];
    boxes.set(lightMap, [Math.min(box[0], u), Math.min(box[1], v), Math.max(box[2], u), Math.max(box[3], v)]);
  });
  const images = new Map([...boxes].map(([lightMap, box]) => [lightMap, read(lightMap, box)]));
  if ([...images.values()].includes(null)) return null;
  found.forEach(([material, u, v], cell) => {
    const range = (material.lightMapIntensity ?? Math.PI) / Math.PI;
    light.set(texel(images.get(material.lightMap), u, v).map((value) => value * range), cell * 3);
  });
  const seen = depth.reduce((total, z) => total + (z < Infinity ? 1 : 0), 0);
  if (seen < n * n * 0.25) return null;
  // mur interrompu (arête, niche) : moyenne des points vus
  const mean = [0, 0, 0];
  depth.forEach((z, cell) => { if (z < Infinity) mean.forEach((_, k) => { mean[k] += light[cell * 3 + k] / seen; }); });
  depth.forEach((z, cell) => { if (z === Infinity) light.set(mean, cell * 3); });
  return light;
};

// Le relief du mur (joints de briques, grain du béton) n'appartient pas à la toile : tout trait plus fin que
// RELIEF est effacé par une médiane, qui garde net le bord des rayons et des ombres larges.
const RELIEF = 0.025;
export const dropRelief = (light, width, height) => {
  const n = LIGHT_GRID;
  const rx = Math.min(5, Math.max(1, Math.round((RELIEF * n) / width)));
  const ry = Math.min(5, Math.max(1, Math.round((RELIEF * n) / height)));
  const median = (from, dx, dy, radius) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const cells = [];
        for (let d = -radius; d <= radius; d += 1) {
          const at = (Math.min(n - 1, Math.max(0, y + d * dy)) * n + Math.min(n - 1, Math.max(0, x + d * dx))) * 3;
          cells.push([luma(from[at], from[at + 1], from[at + 2]), at]);
        }
        const at = cells.sort((p, q) => p[0] - q[0])[radius][1];
        for (let k = 0; k < 3; k += 1) to[(y * n + x) * 3 + k] = from[at + k];
      }
    }
    return to;
  };
  return median(median(light, 0, 1, ry), 1, 0, rx);
};

// Grain du calcul et blocs JPEG effacés ; les faisceaux et les taches de soleil restent.
export const smoothLight = (light, passes = 1) => {
  const n = LIGHT_GRID;
  let from = light;
  for (let pass = 0; pass < passes; pass += 1) {
    const to = new Float32Array(from.length);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        for (let k = 0; k < 3; k += 1) {
          let sum = 0;
          let weight = 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              if (x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n) {
                const w = (2 - Math.abs(dx)) * (2 - Math.abs(dy));
                sum += w * from[((y + dy) * n + x + dx) * 3 + k];
                weight += w;
              }
            }
          }
          to[(y * n + x) * 3 + k] = sum / weight;
        }
      }
    }
    from = to;
  }
  return from;
};

/**
 * Lumière d'une toile : celle du mur, plus celle de son spot.
 * @returns { texture, mean (luminance), lamp (repère de la toile), power }
 */
export const createWallLight = (root, place, share = 0) => {
  const raw = root ? sampleWallLight(root, place) : null;
  const light = raw ? smoothLight(dropRelief(raw, place.width, place.height), 2) : new Float32Array(LIGHT_GRID * LIGHT_GRID * 3).fill(0.6);
  const n = LIGHT_GRID;
  let room = 0;
  let side = 0;
  let low = Infinity;
  let high = 0;
  for (let i = 0; i < n * n; i += 1) {
    const l = luma(light[i * 3], light[i * 3 + 1], light[i * 3 + 2]);
    room += l / (n * n);
    side += (l * ((i % n) / (n - 1) - 0.5) * 2) / (n * n);
    low = Math.min(low, l);
    high = Math.max(high, l);
  }
  const lamp = lampFor(place.height, Math.max(-1, Math.min(1, (side / Math.max(room, 1e-3)) * 4)));
  const power = lampPower(room, high / Math.max(low, 1e-3), share);
  const data = new Uint16Array(n * n * 4);
  let mean = 0;
  for (let i = 0; i < n * n; i += 1) {
    const beam = power * lampAt(lamp, ((i % n + 0.5) / n - 0.5) * place.width, ((Math.floor(i / n) + 0.5) / n - 0.5) * place.height);
    const rgb = ['r', 'g', 'b'].map((channel, k) => light[i * 3 + k] + beam * LAMP_COLOR[channel]);
    mean += luma(...rgb) / (n * n);
    rgb.forEach((v, k) => { data[i * 4 + k] = DataUtils.toHalfFloat(Math.min(v, 60)); });
    data[i * 4 + 3] = DataUtils.toHalfFloat(1);
  }
  const texture = new DataTexture(data, n, n, RGBAFormat, HalfFloatType);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return { texture, mean: Math.max(mean, 1e-3), lamp, power, measured: Boolean(raw) };
};
