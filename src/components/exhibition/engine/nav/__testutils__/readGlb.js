// Outil de TEST seulement (jamais importé par le moteur) : décode un GLB du cerveau (meshopt + quantification)
// en meshes three nommés comme leurs nœuds, matrices monde appliquées. Repris du banc de la nuit (transitions.test.js).
import fs from 'fs';
import { Mesh, BufferGeometry, BufferAttribute, MeshBasicMaterial, DoubleSide, Matrix4, Quaternion, Vector3, Group } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export const readGlb = async (file) => {
  const b = fs.readFileSync(file);
  const jl = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bl = b.readUInt32LE(20 + jl);
  const bin = new Uint8Array(b.buffer, b.byteOffset + 28 + jl, bl);
  await MeshoptDecoder.ready;
  const views = json.bufferViews.map((v) => {
    const ext = v.extensions?.EXT_meshopt_compression;
    if (ext) {
      const src = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength);
      const out = new Uint8Array(ext.count * ext.byteStride);
      MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, src, ext.mode, ext.filter ?? 'NONE');
      return { data: out, stride: ext.byteStride };
    }
    return { data: v.buffer === 0 ? bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) : null, stride: v.byteStride };
  });
  const accessor = (i) => {
    const a = json.accessors[i];
    const v = views[a.bufferView];
    const n = NC[a.type];
    const T = CT[a.componentType];
    const stride = v.stride || n * T.BYTES_PER_ELEMENT;
    const base = a.byteOffset ?? 0;
    const dv = new DataView(v.data.buffer, v.data.byteOffset, v.data.byteLength);
    const out = new Float32Array(a.count * n);
    for (let k = 0; k < a.count; k += 1) for (let c = 0; c < n; c += 1) {
      const o = base + k * stride + c * T.BYTES_PER_ELEMENT;
      let x;
      switch (a.componentType) {
        case 5120: x = dv.getInt8(o); break; case 5121: x = dv.getUint8(o); break;
        case 5122: x = dv.getInt16(o, true); break; case 5123: x = dv.getUint16(o, true); break;
        case 5125: x = dv.getUint32(o, true); break; default: x = dv.getFloat32(o, true);
      }
      out[k * n + c] = a.normalized ? Math.max(x / NORM[a.componentType], -1) : x;
    }
    return { arr: out, n };
  };
  const meshes = [];
  const local = (n) => (Array.isArray(n.matrix) ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(
    new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1]))));
  const root = new Group();
  const walk = (i, parent) => {
    const n = json.nodes[i];
    const world = parent.clone().multiply(local(n));
    if (Number.isInteger(n.mesh)) {
      json.meshes[n.mesh].primitives.forEach((p) => {
        if ((p.mode ?? 4) !== 4) return;
        const pos = accessor(p.attributes.POSITION);
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(pos.arr, pos.n));
        if (Number.isInteger(p.indices)) g.setIndex(new BufferAttribute(Uint32Array.from(accessor(p.indices).arr), 1));
        g.applyMatrix4(world);
        g.computeBoundingSphere(); g.computeBoundingBox();
        const m = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
        m.name = n.name ?? '';
        root.add(m); meshes.push(m);
      });
    }
    (n.children ?? []).forEach((c) => walk(c, world));
  };
  (json.scenes[json.scene ?? 0].nodes).forEach((r) => walk(r, new Matrix4()));
  root.updateMatrixWorld(true);
  return { json, meshes, root };
};

