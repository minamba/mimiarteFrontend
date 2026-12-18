// Adaptateur : réponse publique d'exposition (GET api/exhibitions/collection/{slug}) → configuration du moteur 3D.
//
// Le moteur est UNIQUE : il ne connaît aucun nom ni code d'exposition. Tout ce qui fait une exposition est lu ici,
// dans son JSON (géométrie, sceneKind, caméras, navigation, règles d'accrochage) et ses réglages fusionnés (admin).
// Valeurs par défaut sûres pour tout champ absent ; chaque champ absent est signalé dans `missing` (jamais d'erreur).
//
// Repère du JSON : mètres, Z vers le haut, X à l'est, Y au nord ; azimut mesuré depuis +Y vers +X (degrés).
// Le moteur garde ce repère pour les règles (placeArtworks) et convertit en repère three (Y vers le haut) au rendu.

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// Valeurs sûres : une salle en arc simple, lisible même si le JSON ne dit presque rien.
export const DEFAULTS = Object.freeze({
  bayAngleDeg: 12.966,
  artWallApothem: 22,
  glassApothem: 13,
  eaveApothem: 11.5,
  gardenRadius: 10,
  ceilingArtWall: 5.6,
  ceilingGlass: 7,
  wallThickness: 0.6,
  nicheDepth: 1.2,
  nicheWidth: 4.4,
  usableFacet: 4.4,
  pierWidth: 0.6,
  pierProjection: 0.45,
  ribWidth: 0.24,
  ribDepth: 0.55,
  transomHeight: 3.1,
  mullionWidth: 0.08,
  alcove: { width: 3.2, depth: 0.9, height: 2.6, benchHeight: 0.45, benchDepth: 0.55, slitWidth: 0.3, slitHeight: 2.4, slitSill: 0.6 },
  eyeHeight: 1.65,
  collisionMargin: 0.45,
  hangingCenter: 1.55,
  tallThreshold: 1.5,
  tallBottom: 0.8,
  targetArea: 1.0,
  signatureArea: 1.6,
  maxArtworkWidth: 2.6,
  maxArtworkHeight: 1.7,
  overflowMax: 20,
  overflowGap: 0.4,
  overflowMaxWidth: 1.9,
  minimumArtworks: 2,
  fov: 50,
  transitionS: 1.8,
  colors: { plaster: '#D3CABD', wood: '#B48A60', floor: '#CFC7B8', glass: '#F4F7F6', gravel: '#D8D2C6' },
  lightK: 3500,
  timeOfDay: 'JOUR',
  capacityMode: 'AUTO',
  // Un seul mode « auto » si le JSON n'en donne aucun : 2 à 13 œuvres sur 13 travées.
  capacityModes: {
    AUTO: { bays: 13, n: [2, 13], h: 6, slotVisitSequence: [0, -1, -2, -3, -4, -5, -6, 6, 5, 4, 3, 2, 1] },
  },
});

const point = (p) => (p && num(p.x) !== null && num(p.y) !== null ? { x: p.x, y: p.y, z: num(p.z) ?? 0 } : null);

// Nombres écrits dans une règle en texte (« 14 à 20 œuvres », « 0,40 m », « ≤ 1,9 m ») : lus, jamais devinés.
const numbersIn = (text) => (typeof text === 'string'
  ? [...text.matchAll(/-?\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')))
  : []);

const readModes = (raw, missing) => {
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) {
    missing.push('capacityModes');
    return { ...DEFAULTS.capacityModes };
  }
  const modes = {};
  Object.entries(raw).forEach(([key, m]) => {
    const bays = num(m?.bays);
    const seq = Array.isArray(m?.slotVisitSequence) ? m.slotVisitSequence.filter((k) => Number.isInteger(k)) : null;
    if (!bays || !seq || seq.length !== bays) { missing.push(`capacityModes.${key}`); return; }
    const h = Array.isArray(m.k) && num(m.k[1]) !== null ? m.k[1] : (bays - 1) / 2;
    const n = Array.isArray(m.n) && num(m.n[0]) !== null && num(m.n[1]) !== null ? [m.n[0], m.n[1]] : [bays, bays];
    modes[key] = { bays, n, h, slotVisitSequence: seq, endWallsAzimuthDeg: m.endWallsAzimuthDeg ?? null };
  });
  return Object.keys(modes).length ? modes : { ...DEFAULTS.capacityModes };
};

/**
 * Format exposé d'une œuvre (artworks[].displayFormatCm = { width, height } en cm), lecture PURE.
 * Valide = deux nombres finis > 0 (type vérifié). Absent (undefined / null) : null sans message (règle des m²).
 * Présent mais invalide (texte, 0, négatif, champ manquant, pas un objet) : null + avertissement console.
 * @returns {{width:number, height:number}|null}
 */
export const readDisplayFormatCm = (raw, where = 'artworks[]') => {
  if (raw === undefined || raw === null) return null;
  const ok = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  if (typeof raw === 'object' && !Array.isArray(raw) && ok(raw.width) && ok(raw.height)) return { width: raw.width, height: raw.height };
  if (where === null) return null;   // déjà signalé par l'appelant
  // eslint-disable-next-line no-console
  console.warn(`[exposition] ${where}.displayFormatCm invalide (${JSON.stringify(raw)}) : { width, height } en cm, nombres > 0 attendus ; règle des m² utilisée`);
  return null;
};

// Emplacements d'accrochage décrits dans le JSON (artworks[]) : position, orientation, mur utilisable, rôle.
const readSlots = (raw, missing) => {
  if (!Array.isArray(raw)) { missing.push('artworks'); return []; }
  return raw.filter((s) => Number.isInteger(s?.bay)).map((s) => ({
    bay: s.bay,
    role: s.role === 'SIGNATURE' ? 'SIGNATURE' : 'COLLECTION',
    azimuthDeg: num(s.azimuth_deg),
    position: point(s.position_m),
    facing: Array.isArray(s.facing) && s.facing.length >= 2 ? { x: s.facing[0], y: s.facing[1] } : null,
    maxWidth: num(s.usableWall_m?.maxArtworkWidth),
    maxHeight: num(s.usableWall_m?.maxArtworkHeight),
    // entrée avec un id : déjà signalée par readArtworkRefs (un seul avertissement par œuvre)
    displayFormatCm: readDisplayFormatCm(s.displayFormatCm, typeof s.id === 'string' && s.id.trim() ? null : `travée ${s.bay}`),
  }));
};

const readCameras = (raw, missing) => {
  if (!Array.isArray(raw)) { missing.push('cameras'); return []; }
  return raw.filter((c) => typeof c?.id === 'string').map((c) => ({
    id: c.id,
    position: point(c.position_m),
    lookAt: point(c.lookAt_m),
    fov: num(c.verticalFov_deg) ?? DEFAULTS.fov,
    duration: num(c.transition?.duration_s) ?? DEFAULTS.transitionS,
    fade: c.transition?.type === 'fondu',
    rule: typeof c.position_rule === 'string' ? c.position_rule : null,
  }));
};

// Visite guidée écrite en texte (ou en liste) : on garde, dans l'ordre, les identifiants de caméras qui existent vraiment.
export const tourIds = (text, cameras) => {
  const source = Array.isArray(text) ? text.filter((s) => typeof s === 'string').join(' ') : text;
  if (typeof source !== 'string') return [];
  const known = new Set(cameras.map((c) => c.id));
  return [...source.matchAll(/[A-Za-z][A-Za-z0-9_+-]*/g)].map((m) => m[0]).filter((id) => known.has(id))
    .filter((id, i, all) => all.indexOf(id) === i);
};

// ---------------------------------------------------------------- décor GLB (E4)
// Contrat : cerveau/memoire/fiches/conventions-glb-exposition.md. Le décor GLB n'est choisi que si l'URL est sûre
// (chemin du site, jamais un domaine tiers) ET si l'empreinte sha256 est connue (vérifiée avant l'analyse).
export const SCENE_HARD_CAP_BYTES = 10 * 1024 * 1024;   // plafond dur : au-delà, aucun téléchargement
export const SCENE_DEFAULT_BUDGET = Object.freeze({ desktopBytes: 4 * 1024 * 1024, mobileBytes: 2.5 * 1024 * 1024, timeoutS: 20 });

// URL acceptée : chemin relatif au site (« /… », jamais « //… »), sans « .. », sans schéma ni domaine.
export const isSafeSceneUrl = (url) => typeof url === 'string'
  && /^\/(?!\/)[A-Za-z0-9._~\-/%]+\.glb$/i.test(url.trim())
  && !url.split('/').includes('..');

const SHA256 = /^[0-9a-f]{64}$/;

const readVariant = (raw, path, missing) => {
  if (!raw || typeof raw !== 'object') { missing.push(path); return null; }
  const url = typeof raw.url === 'string' ? raw.url.trim() : null;
  const sha256 = typeof raw.sha256 === 'string' ? raw.sha256.trim().toLowerCase() : null;
  const bytes = Number.isInteger(raw.bytes) && raw.bytes > 0 ? raw.bytes : null;
  if (!isSafeSceneUrl(url)) { missing.push(`${path}.url`); return null; }
  if (!sha256 || !SHA256.test(sha256)) { missing.push(`${path}.sha256`); return null; }
  if (bytes === null) missing.push(`${path}.bytes`);
  return { url, sha256, bytes };
};

/**
 * Bloc scene : réponse de l'API (exhibition.scene) d'abord, puis JSON de l'exposition (config.scene), puis
 * sceneKind/sceneUrl d'E1 (sans empreinte : refusé, signalé). Tout champ manquant ou invalide → procédural.
 * @returns {{ kind:'procedural'|'glb', url?, sha256?, bytes?, mobile?, budget }}
 */
export const readScene = (info, config, missing) => {
  const raw = (info?.scene && typeof info.scene === 'object' ? info.scene : null)
    ?? (config?.scene && typeof config.scene === 'object' ? config.scene : null)
    ?? (String(info?.sceneKind ?? '').toLowerCase() === 'glb' ? { kind: 'glb', url: info.sceneUrl } : null);
  const b = raw?.budget ?? {};
  const budget = {
    desktopBytes: num(b.desktopBytes) ?? SCENE_DEFAULT_BUDGET.desktopBytes,
    mobileBytes: num(b.mobileBytes) ?? SCENE_DEFAULT_BUDGET.mobileBytes,
    timeoutS: num(b.timeoutS) ?? SCENE_DEFAULT_BUDGET.timeoutS,
  };
  const procedural = { kind: 'procedural', budget };
  if (!raw || String(raw.kind ?? '').toLowerCase() !== 'glb') return procedural;
  const main = readVariant(raw, 'scene', missing);
  if (!main) return procedural;
  const mobile = raw.mobile ? readVariant(raw.mobile, 'scene.mobile', missing) : null;
  return { kind: 'glb', ...main, ...(mobile ? { mobile } : {}), budget };
};

/**
 * Exposition du rendu (EV) lue dans config.scene.exposureEv : nombre fini entre -6 et +6, sinon 0.
 * Absente = 0 sans message ; présente mais invalide (type, NaN, hors bornes) = 0 + avertissement console.
 * Générique : le lookdev d'un décor cuit peut être rendu à +x EV, le moteur reprend la même exposition.
 */
export const EXPOSURE_EV_BOUNDS = Object.freeze({ min: -6, max: 6 });
export const readExposureEv = (config) => {
  const v = config?.scene && typeof config.scene === 'object' ? config.scene.exposureEv : undefined;
  if (v === undefined || v === null) return 0;
  if (typeof v === 'number' && Number.isFinite(v) && v >= EXPOSURE_EV_BOUNDS.min && v <= EXPOSURE_EV_BOUNDS.max) return v;
  // eslint-disable-next-line no-console
  console.warn(`[exposition] scene.exposureEv invalide (${JSON.stringify(v)}) : nombre de ${EXPOSURE_EV_BOUNDS.min} à +${EXPOSURE_EV_BOUNDS.max} attendu, 0 utilisé`);
  return 0;
};

// Emplacements nommés du JSON (artworks[].id) : œuvre du catalogue attendue (slug / id), rôle, mur utilisable.
const readArtworkRefs = (raw) => (Array.isArray(raw) ? raw : [])
  .filter((a) => typeof a?.id === 'string' && a.id.trim())
  .map((a) => ({
    slot: `ART_${a.id.trim().replace(/^ART_/, '')}`,
    catalogSlug: typeof a.catalogSlug === 'string' ? a.catalogSlug : null,
    catalogId: Number.isInteger(a.catalogId) ? a.catalogId : null,
    role: a.role === 'SIGNATURE' ? 'SIGNATURE' : 'COLLECTION',
    maxWidth: num(a.usableWall_m?.maxArtworkWidth),
    maxHeight: num(a.usableWall_m?.maxArtworkHeight),
    displayFormatCm: readDisplayFormatCm(a.displayFormatCm, a.id.trim()),
  }));

// Réglage → valeur de preset (couleur). Code inconnu : défaut du JSON, sinon défaut sûr.
const presetHex = (params, key, value, fallback, missing) => {
  const presets = params?.[key]?.presets;
  if (!presets) { missing.push(`adminParameters.${key}`); return fallback; }
  const code = value ?? params[key].default;
  const hex = presets[code]?.hex ?? presets[params[key].default]?.hex;
  return typeof hex === 'string' ? hex : fallback;
};

const allowedOr = (params, key, value, fallback) => {
  const allowed = params?.[key]?.allowed;
  const def = params?.[key]?.default ?? fallback;
  if (value === undefined || value === null) return def;
  return Array.isArray(allowed) && !allowed.includes(value) ? def : value;
};

/**
 * Réponse publique → configuration du moteur.
 * @returns {{ sceneKind, sceneUrl, geometry, modes, slots, cameras, navigation, rules, settings, missing }}
 */
export const toEngineConfig = (response) => {
  const missing = [];
  const info = response?.exhibition ?? {};
  const config = info.config && typeof info.config === 'object' ? info.config : {};
  if (!info.config) missing.push('config');
  const settings = info.settings && typeof info.settings === 'object' ? info.settings : {};

  // Les blocs peuvent être à la racine ou sous un bloc d'exposition par défaut : on lit les deux, sans nom.
  const rulesBlock = Object.values(config).find((v) => v && typeof v === 'object' && v.capacityModes) ?? config;
  const dims = config.dimensions ?? {};
  if (!config.dimensions) missing.push('dimensions');
  const arch = Array.isArray(config.architecture) ? config.architecture : [];
  const bayMod = arch.find((a) => /instanci/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};
  const niche = arch.find((a) => /niche/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};
  const alcove = arch.find((a) => /alcove/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};
  const pier = arch.find((a) => /pilier/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};
  const rib = arch.find((a) => /nervure/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};
  const glass = arch.find((a) => /vitr/i.test(String(a?.type ?? '')))?.dimensions_m ?? {};

  const geometry = {
    bayAngleDeg: num(dims.bayAngle_deg) ?? DEFAULTS.bayAngleDeg,
    artWallApothem: num(dims.artWallApothem_m) ?? DEFAULTS.artWallApothem,
    glassApothem: num(dims.glassApothem_m) ?? DEFAULTS.glassApothem,
    eaveApothem: num(dims.eaveApothem_m) ?? DEFAULTS.eaveApothem,
    gardenRadius: num(dims.gardenRadius_m) ?? DEFAULTS.gardenRadius,
    ceilingArtWall: num(dims.ceilingHeight_m?.artWall) ?? num(bayMod.heightArtWall) ?? DEFAULTS.ceilingArtWall,
    ceilingGlass: num(dims.ceilingHeight_m?.glass) ?? num(bayMod.heightGlass) ?? DEFAULTS.ceilingGlass,
    wallThickness: num(dims.wallThickness_m) ?? DEFAULTS.wallThickness,
    nicheDepth: num(dims.signatureNicheDepth_m) ?? num(niche.depth) ?? DEFAULTS.nicheDepth,
    nicheWidth: num(niche.width) ?? DEFAULTS.nicheWidth,
    usableFacet: num(bayMod.usableFacet) ?? DEFAULTS.usableFacet,
    pierWidth: num(pier.width) ?? DEFAULTS.pierWidth,
    pierProjection: num(pier.projection) ?? DEFAULTS.pierProjection,
    ribWidth: num(rib.width) ?? DEFAULTS.ribWidth,
    ribDepth: num(rib.depth) ?? DEFAULTS.ribDepth,
    transomHeight: num(glass.transomHeight) ?? DEFAULTS.transomHeight,
    mullionWidth: num(glass.mullionWidth) ?? DEFAULTS.mullionWidth,
    alcove: { ...DEFAULTS.alcove, ...Object.fromEntries(Object.entries(alcove).filter(([, v]) => num(v) !== null)) },
  };

  const pr = rulesBlock.placementRules ?? {};
  if (!rulesBlock.placementRules) missing.push('placementRules');
  const hanging = numbersIn(pr.hanging);       // « centre … 1,55 m ; si hauteur > 1,50 m : bas … 0,80 m »
  const size = numbersIn(pr.size);             // « … 1,0 m² (signature : 1,6 m²) … »
  const overflow = numbersIn(pr.overflow);     // « 14 à 20 … 0,40 m d'écart … ≤ 1,9 m … 20 … »
  const minimum = numbersIn(pr.minimum);       // « 1 seule œuvre : pas d'exposition 3D »
  const rules = {
    hangingCenter: hanging[0] ?? DEFAULTS.hangingCenter,
    tallThreshold: hanging[1] ?? DEFAULTS.tallThreshold,
    tallBottom: hanging[2] ?? DEFAULTS.tallBottom,
    targetArea: size[0] ?? DEFAULTS.targetArea,
    signatureArea: size[1] ?? DEFAULTS.signatureArea,
    overflowMax: overflow[1] ?? DEFAULTS.overflowMax,
    overflowGap: overflow[2] ?? DEFAULTS.overflowGap,
    overflowMaxWidth: overflow[3] ?? DEFAULTS.overflowMaxWidth,
    // « 1 seule œuvre : pas d'exposition 3D » → il en faut au moins 2.
    minimumArtworks: minimum.length ? minimum[0] + 1 : DEFAULTS.minimumArtworks,
  };

  const cameras = readCameras(config.cameras, missing);
  const nav = config.navigation ?? {};
  if (!config.navigation) missing.push('navigation');
  const tour = tourIds(nav.guidedTour, cameras);
  const navigation = {
    start: cameras.some((c) => c.id === nav.start) ? nav.start : (tour[0] ?? cameras[0]?.id ?? null),
    eyeHeight: num(nav.eyeHeight_m) ?? DEFAULTS.eyeHeight,
    collisionMargin: num(nav.collisionMargin_m) ?? DEFAULTS.collisionMargin,
    tour,
  };

  const params = rulesBlock.adminParameters ?? config.adminParameters ?? null;
  if (!params) missing.push('adminParameters');
  const merged = {
    plaster: presetHex(params, 'plaster', settings.plaster, DEFAULTS.colors.plaster, missing),
    wood: presetHex(params, 'wood', settings.wood, DEFAULTS.colors.wood, missing),
    floor: presetHex(params, 'floor', settings.floor, DEFAULTS.colors.floor, missing),
    glass: Object.values(config.materialsPbr ?? {}).find((m) => m && typeof m.tint === 'string')?.tint
      || DEFAULTS.colors.glass,
    lightK: allowedOr(params, 'artLightTemperature_K', settings.artLightTemperature_K, DEFAULTS.lightK),
    timeOfDay: allowedOr(params, 'timeOfDay', settings.timeOfDay, DEFAULTS.timeOfDay),
    capacityMode: allowedOr(params, 'capacityMode', settings.capacityMode, DEFAULTS.capacityMode),
    featuredArtwork: Number.isInteger(settings.featuredArtwork) ? settings.featuredArtwork : null,
  };

  const sun = config.lighting?.sun ?? {};
  const light = {
    sunAzimuthDeg: num(sun.azimuth_deg) ?? 150,
    sunElevationDeg: num(sun.elevation_deg) ?? 60,
  };

  if (typeof info.sceneKind !== 'string') missing.push('sceneKind');
  // Décor : 'Glb' seulement si le bloc scene est complet et sûr (URL du site + sha256) ; sinon 'Procedural'.
  const scene = readScene(info, config, missing);
  const sceneKind = scene.kind === 'glb' ? 'Glb' : 'Procedural';

  return {
    sceneKind,
    sceneUrl: scene.kind === 'glb' ? scene.url : null,
    scene,
    exposureEv: readExposureEv(config),
    artworkRefs: readArtworkRefs(config.artworks),
    geometry,
    modes: readModes(rulesBlock.capacityModes, missing),
    slots: readSlots(config.artworks, missing),
    cameras,
    navigation,
    rules,
    settings: merged,
    light,
    missing,
  };
};

// Repère du JSON (Z vers le haut) → repère three (Y vers le haut) : (x, y, z) → [x, z, -y].
export const toThree = (p) => [p.x, p.z ?? 0, -p.y];
