import { Matrix4, Quaternion, Vector3 } from 'three';
import { DEFAULTS } from '../../../lib/content/exhibitionConfig';
import { sizeFor } from './placeArtworks';

// Emplacements et caméras d'un décor GLB (fonctions PURES, sans React ni rendu).
// Contrat : conventions du GLB d'exposition v1 (préfixes ART_, CAM_, NAV_FLOOR, COL_ ; glTF Y vers le haut, mètres).
// Un nœud est décrit par { name, position:[x,y,z], quaternion:[x,y,z,w], camera?:{yfov} } dans le repère three
// (= glTF). Deux sources : le JSON du GLB (tests, contrôles) ou la scène three chargée (moteur).
// Le moteur garde le repère du JSON d'exposition (Z vers le haut) pour l'accrochage : three (x, y, z) → JSON (x, −z, y).

const round = (v, d = 4) => (Math.round(v * 10 ** d) / 10 ** d) + 0;   // + 0 : jamais « −0 »
export const threeToJson = ([x, y, z]) => ({ x: round(x), y: round(-z), z: round(y) });

const describe = (name, matrix, camera) => {
  const p = new Vector3(); const q = new Quaternion(); const s = new Vector3();
  matrix.decompose(p, q, s);
  return { name, position: [p.x, p.y, p.z], quaternion: [q.x, q.y, q.z, q.w], ...(camera ? { camera } : {}) };
};

// Nœuds du chunk JSON d'un GLB, avec leurs matrices monde (parents compris).
export const nodesFromGltfJson = (json) => {
  const nodes = Array.isArray(json?.nodes) ? json.nodes : [];
  const scene = json?.scenes?.[json.scene ?? 0];
  const roots = scene?.nodes ?? nodes.map((_, i) => i);
  const out = [];
  const local = (n) => (Array.isArray(n.matrix) ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(
    new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1])),
  ));
  const walk = (i, parent, depth) => {
    const n = nodes[i];
    if (!n || depth > 64) return;
    const world = parent.clone().multiply(local(n));
    const cam = Number.isInteger(n.camera) ? json.cameras?.[n.camera] : null;
    out.push(describe(n.name ?? '', world, cam?.perspective ? { yfov: cam.perspective.yfov } : (cam ? {} : null)));
    (n.children ?? []).forEach((c) => walk(c, world, depth + 1));
  };
  roots.forEach((r) => walk(r, new Matrix4(), 0));
  return out;
};

// Nœuds d'une scène three chargée (GLTFLoader) : mêmes descriptions, matrices monde à jour.
export const nodesFromObject3D = (root) => {
  const out = [];
  if (!root) return out;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o === root) return;
    out.push(describe(o.name ?? '', o.matrixWorld, o.isPerspectiveCamera ? { yfov: (o.fov * Math.PI) / 180 } : null));
  });
  return out;
};

// Direction « vers le visiteur » d'un emplacement : +Y local Blender = −Z local glTF.
const facingOf = (quaternion) => new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...quaternion));

export const readGlbSlots = (nodes) => nodes
  .filter((n) => /^ART_./.test(n.name))
  .filter((n, i, all) => all.findIndex((m) => m.name === n.name) === i)
  .map((n) => {
    const f = facingOf(n.quaternion);
    const h = Math.hypot(f.x, f.z) || 1;
    return { name: n.name, center: threeToJson(n.position), facing: { x: round(f.x / h), y: round(-f.z / h) } };
  });

// Structure minimale d'un décor : au moins un ART_* et un sol (NAV_FLOOR, à défaut FLOOR_* signalé).
export const checkStructure = (nodes) => {
  const names = nodes.map((n) => n.name);
  const warnings = [];
  const slots = names.filter((n) => /^ART_./.test(n)).length;
  const nav = names.includes('NAV_FLOOR');
  const floors = names.filter((n) => /^FLOOR_/.test(n)).length;
  if (!nav && floors) warnings.push('NAV_FLOOR absent : sol FLOOR_* utilisé pour la navigation');
  if (!names.some((n) => /^COL_/.test(n))) warnings.push('COL_* absent : murs WALL_* utilisés pour les collisions');
  return { ok: slots > 0 && (nav || floors > 0), slots, nav, warnings };
};

// Caméras CAM_* du GLB (position, direction, champ) ; cible et transition reprises du JSON s'il a la même caméra.
export const readGlbCameras = (nodes, jsonCameras = []) => nodes
  .filter((n) => /^CAM_./.test(n.name) && n.camera)
  .map((n) => {
    const fromJson = jsonCameras.find((c) => c.id === n.name);
    const dir = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...n.quaternion));
    const ahead = n.position.map((v, k) => v + 5 * dir.getComponent(k));
    return {
      id: n.name,
      position: threeToJson(n.position),
      lookAt: fromJson?.lookAt ?? threeToJson(ahead),
      fov: n.camera.yfov ? round((n.camera.yfov * 180) / Math.PI, 2) : (fromJson?.fov ?? DEFAULTS.fov),
      duration: fromJson?.duration ?? DEFAULTS.transitionS,
      fade: fromJson?.fade ?? false,
      rule: null,
    };
  });

// ---------------------------------------------------------------- cadre FRAME_* du décor contre la toile réelle

// Règle des 3 % (même tolérance que pour un format vendu) : un cadre du GLB est taillé pour l'œuvre prévue ; si la
// toile accrochée n'a pas son format, il flotterait à côté (contrôle d'Omar, 18/12). Jamais étiré : gardé et recentré,
// ou masqué (aucun cadre de remplacement fabriqué).
export const FRAME_RATIO_TOLERANCE = 0.03;
export const FRAME_MAX_BORDER_M = 0.10;   // bordure au-delà : cadre bien plus grand que la toile
const frDecimal = (v, digits) => v.toFixed(digits).replace('.', ',');   // écriture française : 3,01

/**
 * Décision PURE pour un cadre FRAME_* et la toile réelle du moteur.
 * @param frame { w, h, cx, cy } boîte du cadre dans le plan de l'emplacement (mètres, centre relatif à l'emplacement)
 * @param toile { w, h } taille réelle de la toile (ratio du fichier réel)
 * @returns {{ keep:boolean, reason:string|null, border:number, gap:number, offset:{x:number,y:number} }}
 *   offset = déplacement à appliquer au cadre (dans le plan de l'emplacement) pour le centrer sur la toile.
 */
export const frameFits = (frame, toile) => {
  const ok = (v) => Number.isFinite(v) && v > 0;
  if (!frame || !toile || !ok(frame.w) || !ok(frame.h) || !ok(toile.w) || !ok(toile.h)) {
    return { keep: false, reason: 'tailles inconnues', border: NaN, gap: NaN, offset: { x: 0, y: 0 } };
  }
  const border = Math.min(frame.w - toile.w, frame.h - toile.h) / 2;
  const offset = { x: -(frame.cx ?? 0), y: -(frame.cy ?? 0) };
  if (border < 0) return { keep: false, reason: 'la toile déborde du cadre', border, gap: NaN, offset };
  const opening = (frame.w - 2 * border) / (frame.h - 2 * border);
  const gap = Math.abs(opening / (toile.w / toile.h) - 1);
  if (gap > FRAME_RATIO_TOLERANCE) return { keep: false, reason: `format différent (écart ${frDecimal(gap * 100, 2)} % > 3 %)`, border, gap, offset };
  if (border > FRAME_MAX_BORDER_M) return { keep: false, reason: `bordure de ${frDecimal(border * 100, 1)} cm > 10 cm`, border, gap, offset };
  return { keep: true, reason: null, border, gap, offset };
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Accrochage sur les emplacements du GLB. Le catalogue fait foi (œuvres publiées, pixels réels) :
 *  1. une œuvre va à l'emplacement ART_<id> dont artworks[] du JSON porte son catalogSlug / catalogId ;
 *  2. les œuvres sans emplacement prennent les emplacements libres, dans l'ordre de la visite guidée (CAM_<id>),
 *     puis par nom ;
 *  3. plus d'œuvres que d'emplacements : les restantes ne sont pas accrochées (left, comptées) ;
 *  4. emplacement sans œuvre publiée : vide (jamais d'œuvre de démonstration).
 * Taille : format exposé artworks[].displayFormatCm s'il est donné (largeur du format, hauteur des pixels réels),
 * sinon règles d'E3 (surface cible, mur utilisable, ratio du fichier réel). Centre = origine de l'emplacement.
 * Ordre de chargement (loadRank) : toiles les plus proches de la caméra de départ d'abord.
 * @param artworks œuvres dans l'ordre du modèle (index = vue de la page)
 */
export const hangOnGlbSlots = (artworks, slots, config, startPosition = null) => {
  const list = Array.isArray(artworks) ? artworks : [];
  const refs = config.artworkRefs ?? [];
  const byName = new Map(slots.map((s) => [s.name, s]));
  const taken = new Map();   // nom d'emplacement → index de l'œuvre
  const placed = new Set();

  list.forEach((a, i) => {
    const ref = refs.find((r) => byName.has(r.slot) && !taken.has(r.slot)
      && ((r.catalogSlug && r.catalogSlug === a.slug) || (r.catalogId !== null && r.catalogId === a.id)));
    if (ref) { taken.set(ref.slot, i); placed.add(i); }
  });

  const tour = config.navigation?.tour ?? [];
  const rank = (s) => {
    const k = tour.indexOf(`CAM_${s.name.replace(/^ART_/, '')}`);
    return k < 0 ? Number.MAX_SAFE_INTEGER : k;
  };
  const free = slots.filter((s) => !taken.has(s.name))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const left = [];
  list.forEach((a, i) => {
    if (placed.has(i)) return;
    const slot = free.shift();
    if (!slot) { left.push(a); return; }
    taken.set(slot.name, i);
    placed.add(i);
  });

  const placements = [...taken.entries()].map(([name, i]) => {
    const slot = byName.get(name);
    const ref = refs.find((r) => r.slot === name);
    const role = ref?.role ?? 'COLLECTION';
    const area = role === 'SIGNATURE' ? config.rules.signatureArea : config.rules.targetArea;
    const maxW = ref?.maxWidth ?? DEFAULTS.maxArtworkWidth;
    const maxH = ref?.maxHeight ?? DEFAULTS.maxArtworkHeight;
    const a = list[i];
    // Format exposé de l'exposition (displayFormatCm) s'il est donné, sinon règle des m² (signature à part).
    const format = ref?.displayFormatCm ?? null;
    const sized = sizeFor({ area, pxW: a.imageWidth, pxH: a.imageHeight, maxW, maxH, format });
    if (sized.overFormat) {
      // eslint-disable-next-line no-console
      console.warn(`[exposition] ${name} : image ${a.imageWidth}×${a.imageHeight} px et format exposé ${format.width}×${format.height} cm `
        + `s'écartent de ${(sized.formatGap * 100).toFixed(2).replace('.', ',')} % (> 3 %) : largeur du format, hauteur tirée des pixels (jamais d'étirement)`);
    }
    return {
      artwork: a,
      index: i,
      slot: name,
      bay: null,
      side: null,
      role,
      width: sized.width,
      height: sized.height,   // = largeur × px H / px L du fichier réel
      ratioKnown: sized.ratioKnown,
      area: round(sized.width * sized.height, 4),
      limits: { area, maxW, maxH, format },
      center: { ...slot.center },
      fixedZ: true,           // hauteur donnée par l'emplacement du décor
      facing: slot.facing,
      azimuth: null,
      node: slot.node ?? null, // nœud three de l'emplacement (décor chargé) : cadre FRAME_* ajusté à la toile réelle
      illustrative: true,
    };
  }).sort((p, q) => p.index - q.index);

  const origin = startPosition ?? placements[0]?.center ?? { x: 0, y: 0 };
  [...placements].sort((p, q) => dist(p.center, origin) - dist(q.center, origin))
    .forEach((p, k) => { p.loadRank = k; });

  const empty = slots.filter((s) => ![...taken.keys()].includes(s.name)).map((s) => s.name);
  return { mode: 'GLB', reason: null, bays: [], alcoves: [], doubled: [], placements, left, emptySlots: empty };
};

// Accrochage du moteur sur un décor GLB chargé : œuvres du modèle (réponse publique), index = vue de la page
// (même ordre que model.artworks) ; chargement depuis la caméra de départ (CAM_* du GLB, sinon JSON).
export const glbLayout = (baseLayout, slots, config) => {
  const start = config.cameras.find((c) => c.id === config.navigation.start)?.position ?? null;
  const list = [...baseLayout.placements].sort((a, b) => a.index - b.index).map((p) => p.artwork);
  return hangOnGlbSlots(list, slots, config, start);
};
