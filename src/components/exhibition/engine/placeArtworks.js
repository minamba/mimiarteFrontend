// Accrochage des œuvres (fonction PURE, sans three ni React) : seule porte d'entrée des emplacements des toiles.
//
// Entrées : œuvres publiées dans l'ordre du catalogue (source de vérité), configuration du moteur (exhibitionConfig.js).
// Règles lues dans la configuration (placementRules, capacityModes, emplacements artworks[] du JSON) :
//  - œuvre signature = réglage « featuredArtwork » s'il désigne une œuvre de la liste, sinon la 1re ; travée 0 ;
//  - les autres suivent slotVisitSequence du mode ; travées en trop = alcôves, prises aux extrémités (est puis ouest) ;
//  - mode AUTO = plus petit mode dont la plage n contient le nombre d'œuvres ; au-delà : plus grand mode, deux œuvres
//    par travée latérale en commençant par les extrémités, au plus overflowMax œuvres dans la salle ;
//  - taille : surface cible (signature à part), bornée par le mur utilisable ; hauteur = largeur × px H / px L du
//    fichier réel (jamais d'étirement, jamais de recadrage) ; centre à hangingCenter, ou bas à tallBottom si grande.
// Les positions viennent de artworks[].position_m du JSON quand il les donne (sinon : calculées depuis la géométrie).
// Repère : celui du JSON (mètres, Z vers le haut, azimut depuis +Y vers +X).

const rad = (deg) => (deg * Math.PI) / 180;
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;

// Format exposé donné par l'exposition (artworks[].displayFormatCm, lu et vérifié par exhibitionConfig.js) :
// générique, aucune règle propre à une exposition ; absent ou invalide = règle des m².
export const FORMAT_RATIO_TOLERANCE = 0.03;   // même tolérance qu'un format vendu (règle des proportions)

/**
 * Taille d'une toile au format exposé (fonction PURE). Largeur = format.width / 100 ; hauteur = largeur × px H / px L
 * du fichier réel (jamais d'étirement, règle prioritaire des proportions) : elle vaut format.height / 100 quand les
 * proportions coïncident. Pixels inconnus : format exact, provisoire. formatGap = |ratio image ÷ ratio format − 1| ;
 * au-delà de 3 %, overFormat = true (à signaler : frameFits jugera le cadre).
 */
export const sizeForFormat = (format, pxW, pxH) => {
  const width = format.width / 100;
  if (!(pxW > 0 && pxH > 0)) return { width, height: format.height / 100, ratioKnown: false, source: 'format', formatGap: null, overFormat: false };
  const formatGap = Math.abs((pxW / pxH) / (format.width / format.height) - 1);
  return {
    width,
    height: (width * pxH) / pxW,
    ratioKnown: true,
    source: 'format',
    formatGap,
    overFormat: formatGap > FORMAT_RATIO_TOLERANCE,
  };
};

// Taille affichée : format exposé s'il est donné (displayFormatCm), sinon surface cible bornée par le mur ;
// hauteur tirée de la largeur et des pixels réels (ratio exact).
export const sizeFor = ({ area, pxW, pxH, maxW, maxH, format = null }) => {
  if (format) return sizeForFormat(format, pxW, pxH);
  if (!(pxW > 0 && pxH > 0)) {
    // Pixels inconnus : carré provisoire, recalculé par la toile dès que le fichier réel est chargé.
    const side = Math.min(Math.sqrt(area), maxW, maxH);
    return { width: side, height: side, ratioKnown: false };
  }
  const ratio = pxW / pxH;
  let width = Math.sqrt(area * ratio);
  if (width > maxW) width = maxW;
  if ((width * pxH) / pxW > maxH) width = (maxH * pxW) / pxH;
  return { width, height: (width * pxH) / pxW, ratioKnown: true };
};

// Hauteur du centre : ligne d'accrochage, ou bas de l'œuvre relevé pour une grande œuvre.
export const hangingZ = (height, rules) => (height > rules.tallThreshold ? rules.tallBottom + height / 2 : rules.hangingCenter);

const modeEntries = (modes) => Object.entries(modes).sort((a, b) => a[1].bays - b[1].bays);

// Mode de capacité : réglage admin s'il convient au nombre d'œuvres, sinon AUTO.
export const chooseMode = (count, modes, forced) => {
  const entries = modeEntries(modes);
  if (!entries.length) return null;
  const [largestKey] = entries[entries.length - 1];
  const fits = (key, m) => count >= m.n[0] && (count <= m.n[1] || key === largestKey);
  if (forced && forced !== 'AUTO' && modes[forced] && fits(forced, modes[forced])) return forced;
  const found = entries.find(([, m]) => count >= m.n[0] && count <= m.n[1]);
  if (found) return found[0];
  return count > entries[entries.length - 1][1].n[1] ? largestKey : entries[0][0];
};

// Travées latérales des extrémités vers le centre, en alternant est (+) puis ouest (−).
export const extremitiesFirst = (h) => {
  const out = [];
  for (let k = h; k >= 1; k -= 1) out.push(k, -k);
  return out;
};

// Emplacement d'une travée : celui du JSON s'il existe, sinon calculé depuis la géométrie.
const slotFor = (bay, config) => {
  const g = config.geometry;
  const fromJson = config.slots.find((s) => s.bay === bay);
  const azimuth = fromJson?.azimuthDeg ?? bay * g.bayAngleDeg;
  const a = rad(azimuth);
  const r = g.artWallApothem + (bay === 0 ? g.nicheDepth : 0) - 0.045;   // 1 cm du mur + 3,5 cm de chant
  const position = fromJson?.position ?? { x: r * Math.sin(a), y: r * Math.cos(a), z: 0 };
  const facing = fromJson?.facing ?? { x: -Math.sin(a), y: -Math.cos(a) };
  return {
    bay,
    azimuth,
    role: fromJson?.role ?? (bay === 0 ? 'SIGNATURE' : 'COLLECTION'),
    position,
    facing,
    maxWidth: fromJson?.maxWidth ?? config.rules.maxArtworkWidth ?? 2.6,
    maxHeight: fromJson?.maxHeight ?? config.rules.maxArtworkHeight ?? 1.7,
    format: fromJson?.displayFormatCm ?? null,   // format exposé (exhibitionConfig.readDisplayFormatCm)
  };
};

/**
 * @param {Array<{id:number, imageWidth?:number, imageHeight?:number}>} artworks œuvres publiées, ordre du catalogue
 * @param {object} config configuration du moteur (toEngineConfig)
 * @returns {{ mode:string|null, reason:string|null, bays:number[], alcoves:number[], doubled:number[],
 *   placements:Array<object>, left:Array<object> }}
 */
export const placeArtworks = (artworks, config) => {
  const list = Array.isArray(artworks) ? artworks.filter(Boolean) : [];
  const { rules, settings, modes } = config;
  const empty = { mode: null, bays: [], alcoves: [], doubled: [], placements: [], left: list };
  if (list.length < rules.minimumArtworks) return { ...empty, reason: 'MINIMUM' };

  // Ordre : signature d'abord, puis l'ordre du catalogue.
  const featured = list.find((a) => a.id === settings.featuredArtwork) ?? list[0];
  const ordered = [featured, ...list.filter((a) => a !== featured)];
  const inRoom = ordered.slice(0, rules.overflowMax);
  const left = ordered.slice(rules.overflowMax);
  const count = inRoom.length;

  const mode = chooseMode(count, modes, settings.capacityMode);
  if (!mode) return { ...empty, reason: 'MODES' };
  const m = modes[mode];
  const bays = [...m.slotVisitSequence].sort((a, b) => a - b);

  const lateral = extremitiesFirst(m.h).filter((k) => bays.includes(k));
  const alcoves = count < m.bays ? lateral.slice(0, m.bays - count) : [];
  const doubled = count > m.bays ? lateral.slice(0, Math.min(count - m.bays, lateral.length)) : [];

  const placements = [];
  let next = 0;
  m.slotVisitSequence.forEach((bay) => {
    if (alcoves.includes(bay) || next >= count) return;
    const slot = slotFor(bay, config);
    const isDouble = doubled.includes(bay);
    const sides = isDouble ? ['left', 'right'] : [null];
    const group = sides.map((side, i) => ({ side, artwork: inRoom[next + i] })).filter((x) => x.artwork);
    next += group.length;

    const area = slot.role === 'SIGNATURE' ? rules.signatureArea : rules.targetArea;
    const maxW = group.length > 1 ? Math.min(slot.maxWidth, rules.overflowMaxWidth) : slot.maxWidth;
    // Format exposé : seulement pour une œuvre seule dans sa travée (deux œuvres côte à côte : règle des m²).
    const format = group.length === 1 ? slot.format : null;
    const sized = group.map((g) => ({
      ...g,
      ...sizeFor({ area, pxW: g.artwork.imageWidth, pxH: g.artwork.imageHeight, maxW, maxH: slot.maxHeight, format }),
    }));
    // Deux œuvres côte à côte : écart fixe entre les bords ; à droite du visiteur = (−facing.y, facing.x).
    const right = { x: -slot.facing.y, y: slot.facing.x };
    sized.forEach((s) => {
      let offset = 0;
      if (s.side === 'left') offset = -(rules.overflowGap / 2 + s.width / 2);
      if (s.side === 'right') offset = rules.overflowGap / 2 + s.width / 2;
      placements.push({
        artwork: s.artwork,
        index: placements.length,
        bay,
        side: s.side,
        role: slot.role,
        width: s.width,
        height: s.height,   // = largeur × px H / px L, jamais arrondie (ratio exact)
        ratioKnown: s.ratioKnown,
        area: round(s.width * s.height, 4),
        limits: { area, maxW, maxH: slot.maxHeight, format },   // bornes reprises par la toile avec les pixels du fichier chargé
        center: {
          x: round(slot.position.x + right.x * offset),
          y: round(slot.position.y + right.y * offset),
          z: round(hangingZ(s.height, rules)),
        },
        facing: slot.facing,
        azimuth: slot.azimuth,
        illustrative: true,   // dimensions depuis les pixels réels à surface cible (formats vendus non lus ici)
      });
    });
  });

  return { mode, reason: null, bays, alcoves, doubled, placements, left };
};
