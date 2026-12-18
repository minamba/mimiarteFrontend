// Fabrique le GLB de test MINIMAL du moteur d'exposition (aucune dépendance : Node seul, zlib pour le PNG).
// Contenu (conventions du GLB d'exposition v1) : sol NAV_FLOOR, murs WALL_A / WALL_B, collision COL_A,
// empties ART_TEST-001 / ART_TEST-002, caméra CAM_ENTREE, UV0 + UV1, lightmap LM_TEST (PNG 16 × 16)
// désignée par extras.mimiarte_lightmap des matériaux. Déterministe : même sha256 à chaque exécution.
//
// Usage : node scripts/glb-test/fabriquer-glb-minimal.mjs [sortie.glb]
//         (défaut : src/components/exhibition/engine/__fixtures__/scene-minimale.glb)
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? path.join(here, '../../src/components/exhibition/engine/__fixtures__/scene-minimale.glb');

// ---------------------------------------------------------------- PNG 16 × 16 (dégradé doux, RVB 8 bits)
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const png = (() => {
  const W = 16; const H = 16;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y += 1) {
    raw[y * (W * 3 + 1)] = 0;   // filtre « aucun »
    for (let x = 0; x < W; x += 1) {
      const v = 150 + Math.round((x + y) * 3);
      raw.set([v, v - 6, v - 14], y * (W * 3 + 1) + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
})();

// ---------------------------------------------------------------- géométrie (repère glTF : Y vers le haut, mètres)
// Un quadrilatère : 4 sommets (a, b, c, d dans le sens trigo vu de face), normale, UV0 0-1, UV1 = case de l'atlas.
const quad = (a, b, c, d, n, uv1) => ({
  pos: [...a, ...b, ...c, ...d],
  nor: [...n, ...n, ...n, ...n],
  uv0: [0, 1, 1, 1, 1, 0, 0, 0],
  uv1: [uv1[0], uv1[3], uv1[2], uv1[3], uv1[2], uv1[1], uv1[0], uv1[1]],
  idx: [0, 1, 2, 0, 2, 3],
});
const MESHES = [
  { name: 'NAV_FLOOR', material: 1, ...quad([-5, 0, 5], [5, 0, 5], [5, 0, -5], [-5, 0, -5], [0, 1, 0], [0, 0, 0.5, 0.5]) },
  { name: 'WALL_A', material: 0, ...quad([-5, 0, -5], [5, 0, -5], [5, 3, -5], [-5, 3, -5], [0, 0, 1], [0.5, 0, 1, 0.5]) },
  { name: 'WALL_B', material: 0, ...quad([5, 0, -5], [5, 0, 5], [5, 3, 5], [5, 3, -5], [-1, 0, 0], [0, 0.5, 0.5, 1]) },
  { name: 'COL_A', material: 2, ...quad([-5, 0, -4.98], [5, 0, -4.98], [5, 3, -4.98], [-5, 3, -4.98], [0, 0, 1], [0.5, 0.5, 1, 1]) },
];

const parts = [];
let offset = 0;
const bufferViews = [];
const accessors = [];
const push = (buf, target) => {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) });
  parts.push(buf); offset += buf.length;
  return bufferViews.length - 1;
};
const f32 = (arr) => Buffer.from(new Float32Array(arr).buffer);
const accessor = (arr, type, comps, withBounds) => {
  const view = push(f32(arr), 34962);
  const acc = { bufferView: view, componentType: 5126, count: arr.length / comps, type };
  if (withBounds) {
    acc.min = [0, 1, 2].map((k) => Math.min(...arr.filter((_, i) => i % 3 === k)));
    acc.max = [0, 1, 2].map((k) => Math.max(...arr.filter((_, i) => i % 3 === k)));
  }
  accessors.push(acc);
  return accessors.length - 1;
};

const meshes = MESHES.map((m) => {
  const POSITION = accessor(m.pos, 'VEC3', 3, true);
  const NORMAL = accessor(m.nor, 'VEC3', 3, false);
  const TEXCOORD_0 = accessor(m.uv0, 'VEC2', 2, false);
  const TEXCOORD_1 = accessor(m.uv1, 'VEC2', 2, false);
  const view = push(Buffer.from(new Uint16Array(m.idx).buffer), 34963);
  accessors.push({ bufferView: view, componentType: 5123, count: m.idx.length, type: 'SCALAR' });
  return { name: m.name, primitives: [{ attributes: { POSITION, NORMAL, TEXCOORD_0, TEXCOORD_1 }, indices: accessors.length - 1, material: m.material }] };
});
const imageView = push(png);

const S = Math.SQRT1_2;
const json = {
  asset: { version: '2.0', generator: 'MimiArte fabriquer-glb-minimal.mjs' },
  scene: 0,
  scenes: [{ name: 'Scene', nodes: [0, 1, 2, 3, 4, 5, 6] }],
  nodes: [
    { name: 'NAV_FLOOR', mesh: 0 },
    { name: 'WALL_A', mesh: 1 },
    { name: 'WALL_B', mesh: 2 },
    { name: 'COL_A', mesh: 3 },
    // +Y local Blender (= −Z local glTF) vers le visiteur : WALL_A regarde +Z, WALL_B regarde −X.
    { name: 'ART_TEST-001', translation: [0, 1.6, -4.96], rotation: [0, 1, 0, 0] },
    { name: 'ART_TEST-002', translation: [4.96, 1.5, 0], rotation: [0, S, 0, S] },
    { name: 'CAM_ENTREE', camera: 0, translation: [0, 1.65, 4] },
  ],
  cameras: [{ type: 'perspective', perspective: { yfov: (50 * Math.PI) / 180, znear: 0.1, zfar: 200, aspectRatio: 1.7778 } }],
  meshes,
  materials: [
    { name: 'MAT_MUR', pbrMetallicRoughness: { baseColorFactor: [0.83, 0.79, 0.74, 1], metallicFactor: 0, roughnessFactor: 0.9 },
      extras: { mimiarte_lightmap: 'LM_TEST', mimiarte_lightmap_intensity: 1 } },
    { name: 'MAT_SOL', pbrMetallicRoughness: { baseColorFactor: [0.8, 0.78, 0.72, 1], metallicFactor: 0, roughnessFactor: 0.8 },
      extras: { mimiarte_lightmap: 'LM_TEST' } },
    { name: 'MAT_COL', pbrMetallicRoughness: { baseColorFactor: [1, 0, 1, 1], metallicFactor: 0 } },
  ],
  images: [{ name: 'LM_TEST', mimeType: 'image/png', bufferView: imageView }],
  samplers: [{ magFilter: 9729, minFilter: 9729 }],
  textures: [{ name: 'LM_TEST', source: 0, sampler: 0 }],
  accessors,
  bufferViews,
  buffers: [{ byteLength: 0 }],
};

let bin = Buffer.concat(parts);
bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
json.buffers[0].byteLength = bin.length;
let js = Buffer.from(JSON.stringify(json), 'utf8');
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const header = Buffer.alloc(12);
const total = 12 + 8 + js.length + 8 + bin.length;
header.write('glTF', 0, 'ascii'); header.writeUInt32LE(2, 4); header.writeUInt32LE(total, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
const glb = Buffer.concat([header, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]);
writeFileSync(out, glb);
console.log(`${path.basename(out)} ${glb.length} octets sha256 ${createHash('sha256').update(glb).digest('hex')}`);
