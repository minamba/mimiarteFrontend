import { Box3, DoubleSide, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { frameFits } from '../glbSlots';

// Préparation d'un décor GLB chargé (fonctions sans React, testables avec de petits objets three).
//  - lumière CUITE : un matériau qui désigne une lightmap (extras.mimiarte_lightmap → material.userData) devient un
//    MeshBasicMaterial (couleur + texture du GLB) avec lightMap sur UV1 (texture.channel = 1) ;
//  - aucune lumière du GLB (L_*, lumières glTF) et aucune ombre temps réel ;
//  - GLB sans lightmap : MeshLambertMaterial, éclairé par UNE ambiance douce ajoutée par le décor (signalé) ;
//  - NAV_FLOOR et COL_* : cachés au rendu (gardés pour les rayons) ;
//  - sous un emplacement ART_* : seul le cadre FRAME_* reste (la toile vient du catalogue, jamais du GLB).

export const LIGHTMAP_KEY = 'mimiarte_lightmap';
export const LIGHTMAP_INTENSITY_KEY = 'mimiarte_lightmap_intensity';

export const lightmapNames = (root) => {
  const names = new Set();
  root.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach((m) => { const n = m.userData?.[LIGHTMAP_KEY]; if (typeof n === 'string' && n) names.add(n); });
  });
  return [...names];
};

const bake = (m, lightmaps, geometry, stats) => {
  const name = m.userData?.[LIGHTMAP_KEY];
  const lm = typeof name === 'string' ? lightmaps.get(name) : null;
  const base = { color: m.color?.clone?.(), map: m.map ?? null, name: m.name, side: m.side,
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest };
  if (lm && geometry?.attributes?.uv1) {
    lm.channel = 1;                    // UV1 (TEXCOORD_1) = UV de la lightmap
    lm.colorSpace = SRGBColorSpace;
    stats.baked += 1;
    const intensity = Number(m.userData?.[LIGHTMAP_INTENSITY_KEY]);
    return new MeshBasicMaterial({ ...base, lightMap: lm, lightMapIntensity: Number.isFinite(intensity) ? intensity : 1 });
  }
  if (name) stats.missingLightmap.add(lm ? `${name} (UV1 absente)` : name);
  stats.unlit += 1;
  return new MeshLambertMaterial(base);
};

/**
 * @param root scène three (gltf.scene)
 * @param lightmaps Map nom d'image → Texture
 * @returns {{ baked:boolean, warnings:string[], removedLights:number }}
 */
export const prepareGlbScene = (root, lightmaps = new Map()) => {
  const remove = [];
  root.traverse((o) => {
    if (o.isLight || /^L_/.test(o.name)) remove.push(o);
    if (/^ART_./.test(o.name)) o.children.forEach((c) => { if (!/^FRAME_/.test(c.name)) remove.push(c); });
  });
  remove.forEach((o) => o.parent?.remove(o));

  const stats = { baked: 0, unlit: 0, missingLightmap: new Set() };
  const replaced = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.receiveShadow = false;
    if (o.name === 'NAV_FLOOR' || /^COL_/.test(o.name)) {
      o.visible = false;   // invisible au rendu, touché par les rayons des deux côtés
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m) m.side = DoubleSide; });
      return;
    }
    const one = (m) => {
      if (!replaced.has(m)) replaced.set(m, bake(m, lightmaps, o.geometry, stats));
      return replaced.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  replaced.forEach((_, old) => old.dispose?.());

  const warnings = [];
  if (stats.missingLightmap.size) warnings.push(`lightmap introuvable : ${[...stats.missingLightmap].join(', ')}`);
  if (stats.baked === 0) warnings.push('aucune lightmap : ambiance douce unique');
  return { baked: stats.baked > 0 && stats.unlit === 0, warnings, removedLights: remove.filter((o) => o.isLight).length };
};

// ---------------------------------------------------------------- cadre FRAME_* contre la toile réelle

// Repère du plan de l'emplacement : position + rotation du nœud ART_*, SANS son échelle (mètres réels).
const slotBasis = (slot) => {
  slot.updateWorldMatrix(true, false);
  const p = new Vector3(); const q = new Quaternion(); const s = new Vector3();
  slot.matrixWorld.decompose(p, q, s);
  return new Matrix4().compose(p, q, new Vector3(1, 1, 1));
};

/** Boîte du cadre dans le plan de l'emplacement : { w, h, cx, cy } (x = largeur, y = hauteur du mur), ou null. */
export const frameBoxInSlot = (slot, frame) => {
  if (!slot || !frame) return null;
  const inv = slotBasis(slot).invert();
  frame.updateWorldMatrix(true, true);
  const box = new Box3();
  frame.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)));
  });
  if (box.isEmpty()) return null;
  return { w: box.max.x - box.min.x, h: box.max.y - box.min.y, cx: (box.max.x + box.min.x) / 2, cy: (box.max.y + box.min.y) / 2 };
};

/**
 * Applique la règle des 3 % (frameFits) au cadre FRAME_* d'un emplacement, une fois la taille réelle de la toile connue :
 * gardé → visible et recentré sur la toile (le centre de la toile = origine de l'emplacement) par une TRANSLATION seule
 * (jamais d'échelle) ; sinon masqué (visible = false). Sans cadre : null.
 */
export const fitFrameToCanvas = (slot, toile) => {
  const frame = slot?.children?.find((c) => /^FRAME_/.test(c.name));
  if (!frame) return null;
  const decision = frameFits(frameBoxInSlot(slot, frame), toile);
  frame.visible = decision.keep;
  if (decision.keep && (decision.offset.x || decision.offset.y)) {
    const basis = slotBasis(slot);
    const origin = new Vector3().applyMatrix4(basis);
    const delta = new Vector3(decision.offset.x, decision.offset.y, 0).applyMatrix4(basis).sub(origin);
    const world = frame.getWorldPosition(new Vector3()).add(delta);
    frame.position.copy(frame.parent ? frame.parent.worldToLocal(world) : world);
    frame.updateMatrixWorld(true);
  }
  return { frame: frame.name, ...decision };
};
