import { Box3, DoubleSide, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { frameFits } from '../glbSlots';

// Préparation d'un décor GLB chargé (fonctions sans React, testables avec de petits objets three).
//  - lumière CUITE : un matériau qui désigne une lightmap (extras.mimiarte_lightmap → material.userData) devient un
//    MeshBasicMaterial (couleur + texture du GLB) avec lightMap sur UV1 (texture.channel = 1) ;
//  - aucune lumière du GLB (L_*, lumières glTF) et aucune ombre temps réel ;
//  - GLB sans lightmap : MeshLambertMaterial, éclairé par UNE ambiance douce ajoutée par le décor (signalé) ;
//  - NAV_FLOOR et COL_* : cachés au rendu (gardés pour les rayons) ;
//  - sous un emplacement ART_* : seul le cadre FRAME_* reste (la toile vient du catalogue, jamais du GLB) ;
//  - TOUT cadre FRAME_* est masqué au chargement (2e contrôle d'Omar, 18/12) : celui qui n'est pas enfant direct d'un
//    ART_* le reste pour toujours ; celui d'un emplacement attend la taille réelle de l'image (fitFrameToCanvas).

const FRAME_RE = /^FRAME_/;
const SLOT_RE = /^ART_./;
export const FRAME_REASON_ORPHAN = 'pas enfant direct d\'un ART_';
export const FRAME_REASON_NO_IMAGE = 'image non chargée';

// Registre des cadres masqués (nom → raison), porté par le nœud racine du décor (le plus proche ancêtre qui l'a ;
// à défaut, le sommet de l'arbre). Il donne data-frames-hidden.
export const hiddenFrames = (o) => {
  let top = o;
  for (let n = o; n; n = n.parent) {
    if (n.userData?.framesHidden instanceof Map) return n.userData.framesHidden;
    top = n;
  }
  top.userData.framesHidden = new Map();
  return top.userData.framesHidden;
};

/** Écrit le nombre de cadres masqués du décor sur l'élément de statut (data-frames-hidden). */
export const reportHiddenFrames = (o, statusElement) => {
  const n = hiddenFrames(o).size;
  statusElement?.setAttribute?.('data-frames-hidden', String(n));
  return n;
};

export const LIGHTMAP_KEY = 'mimiarte_lightmap';
export const LIGHTMAP_INTENSITY_KEY = 'mimiarte_lightmap_intensity';
export const PAVILION_MARKER = 'RENDER_PAVILLON';

// This decor supplies its own PBR materials and lights.
export const preparePavilion = (root, mobile) => {
  const glass = new Set();
  root.traverse((object) => {
    if (object.isDirectionalLight) {
      // Blender exports photometric units, while this gallery uses scene-relative light levels.
      object.intensity /= 683;
      object.castShadow = true;
      const size = mobile ? 1024 : 2048;
      object.shadow.mapSize.set(size, size);
      object.shadow.autoUpdate = false;
      object.shadow.needsUpdate = true;
      Object.assign(object.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 45 });
      object.shadow.camera.updateProjectionMatrix();
      object.shadow.normalBias = 0.025;
      object.shadow.bias = -0.00015;
    }
    if (object.isSpotLight) {
      object.intensity /= 1000;
      object.penumbra = 0.9;
    }
    if (!object.isMesh) return;
    if (object.name === 'NAV_FLOOR' || /^COL_/.test(object.name)) {
      object.visible = false;
      object.material.side = DoubleSide;
      return;
    }
    const materials = [object.material].flat();
    materials.forEach((material) => {
      if (material.transparent) glass.add(material);
    });
    const opaque = materials.every((material) => !material.transparent);
    object.castShadow = opaque && !/^(?:FLOOR_|PATIO_Gravier)/.test(object.name);
    object.receiveShadow = opaque;
  });
  glass.forEach((material) => {
    material.forceSinglePass = true;
    material.depthWrite = false;
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float grazing = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 4.0);
          #ifdef USE_ENVMAP
            vec3 reflection = getIBLRadiance(normalize(vViewPosition), normal, roughnessFactor);
            outgoingLight = mix(outgoingLight, reflection, 0.72 + 0.28 * grazing);
          #endif
          diffuseColor.a = mix(diffuseColor.a, 0.65, grazing);
        #include <opaque_fragment>
      `);
    };
  });
};

export const lightmapNames = (root) => {
  const names = new Set();
  root.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach((m) => { const n = m.userData?.[LIGHTMAP_KEY]; if (typeof n === 'string' && n) names.add(n); });
  });
  return [...names];
};

/**
 * Index de la texture glTF qui porte la lightmap nommée (nom de l'image désigné par extras.mimiarte_lightmap) :
 * texture de même nom, ou texture dont la source est cette image — source directe (PNG/JPEG) ou source d'une
 * extension d'image (KHR_texture_basisu pour le KTX2, EXT_texture_webp, EXT_texture_avif). -1 si aucune.
 */
export const lightmapTextureIndex = (json, name) => {
  const image = (json?.images ?? []).findIndex((im) => im?.name === name);
  const sources = (t) => [t?.source, ...Object.values(t?.extensions ?? {}).map((e) => e?.source)];
  return (json?.textures ?? []).findIndex((t) => t?.name === name || (image >= 0 && sources(t).includes(image)));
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

  // Cadres : masqués par défaut, décision en attente de l'image ; hors d'un ART_* direct → masqués pour de bon.
  const hidden = new Map();
  root.userData.framesHidden = hidden;
  const frames = [];
  root.traverse((o) => { if (FRAME_RE.test(o.name)) frames.push(o); });
  frames.forEach((f) => {
    f.visible = false;
    if (SLOT_RE.test(f.parent?.name ?? '')) {
      hidden.set(f.name, FRAME_REASON_NO_IMAGE);
    } else {
      f.userData.frameOrphan = true;
      hidden.set(f.name, FRAME_REASON_ORPHAN);
      console.info(`[exposition] cadre ${f.name} masqué : ${FRAME_REASON_ORPHAN}`);   // eslint-disable-line no-console
    }
  });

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
  return {
    baked: stats.baked > 0 && stats.unlit === 0,
    warnings,
    removedLights: remove.filter((o) => o.isLight).length,
    framesHidden: hidden.size,
  };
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
 * Applique la règle des 3 % (frameFits) à CHAQUE cadre FRAME_* enfant direct de l'emplacement, une fois la taille
 * réelle de la toile connue : gardé → visible et recentré sur la toile (le centre de la toile = origine de
 * l'emplacement) par une TRANSLATION seule (jamais d'échelle) ; sinon masqué (visible = false).
 * toile absente (image en échec ou pas encore chargée) → tous masqués, raison « image non chargée ».
 * @returns tableau des décisions [{ frame, keep, reason, … }], ou null si l'emplacement n'a aucun cadre.
 */
export const fitFrameToCanvas = (slot, toile) => {
  const frames = (slot?.children ?? []).filter((c) => FRAME_RE.test(c.name));
  if (!frames.length) return null;
  return frames.map((frame) => {
    const decision = toile
      ? frameFits(frameBoxInSlot(slot, frame), toile)
      : { keep: false, reason: FRAME_REASON_NO_IMAGE, border: NaN, gap: NaN, offset: { x: 0, y: 0 } };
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
  });
};
