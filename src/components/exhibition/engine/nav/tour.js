// Ordre de visite = navigation.guidedTour servi par l'API (décision de Min's, 19/12 02:19) : les flèches, les vignettes,
// la numérotation « Œuvre k / n » et la visite guidée suivent le parcours des salles, plus l'ordre des slugs.
// Fonctions PURES. Lien œuvre ↔ caméra : artworks[] de la config (slot ART_<x>, catalogSlug / catalogId) et
// caméra CAM_<x> de la visite (même convention que hangOnGlbSlots).

export const cameraOfSlot = (slot) => (slot ? `CAM_${String(slot).replace(/^ART_/, '')}` : null);

const refFor = (artwork, refs) => refs.find((r) => (r.catalogSlug && r.catalogSlug === artwork.slug)
  || (r.catalogId !== null && r.catalogId !== undefined && r.catalogId === artwork.id));

/**
 * Œuvres publiées triées selon la visite guidée. Une œuvre sans caméra dans la visite garde son ordre relatif, après.
 * Tri stable : sans visite (ou sans lien), l'ordre reçu est inchangé.
 */
export const orderByTour = (artworks, config) => {
  const tour = config?.navigation?.tour ?? [];
  const refs = config?.artworkRefs ?? [];
  const rank = (a) => {
    const ref = refFor(a, refs);
    const k = ref ? tour.indexOf(cameraOfSlot(ref.slot)) : -1;
    return k < 0 ? Number.MAX_SAFE_INTEGER : k;
  };
  return artworks.map((a, i) => ({ a, i, r: rank(a) })).sort((x, y) => x.r - y.r || x.i - y.i).map((x) => x.a);
};

/**
 * Caméra de la visite qui correspond à une vue de la page ('intro', 'overview' ou index d'œuvre).
 */
export const cameraIdOfView = (view, config, layout) => {
  const start = config.navigation.start;
  if (view === 'intro') return start;
  if (view === 'overview') return config.navigation.tour.find((t) => t !== start) ?? start;
  const p = layout?.placements?.find((x) => x.index === view);
  return p ? cameraOfSlot(p.slot) : null;
};

/**
 * Étapes de passage de la visite entre deux vues voisines du parcours : caméras de la visite situées entre les deux,
 * qui ne sont la caméra d'aucune œuvre accrochée (ex. une caméra de salle entre deux œuvres de salles voisines). En arrière (flèche
 * gauche) : les mêmes, à l'envers. Vues non voisines dans la visite : aucune étape (plus court chemin).
 * @returns string[] identifiants de caméras, dans l'ordre de marche
 */
export const passesBetween = (fromId, toId, config, layout) => {
  const tour = config?.navigation?.tour ?? [];
  const a = tour.indexOf(fromId); const b = tour.indexOf(toId);
  if (a < 0 || b < 0 || a === b) return [];
  const artworkCams = new Set((layout?.placements ?? []).map((p) => cameraOfSlot(p.slot)).filter(Boolean));
  const lo = Math.min(a, b); const hi = Math.max(a, b);
  const between = tour.slice(lo + 1, hi);
  if (between.some((id) => artworkCams.has(id))) return [];
  return a < b ? between : [...between].reverse();
};

/**
 * Positions des étapes de passage d'une transition de la page (vue → vue), prises dans les points du graphe.
 * Une étape absente du graphe (caméra hors hauteur des yeux) est ignorée.
 */
export const transitionVia = (fromView, toView, config, layout, points = []) => {
  if (fromView === undefined || fromView === null) return [];
  const ids = passesBetween(cameraIdOfView(fromView, config, layout), cameraIdOfView(toView, config, layout), config, layout);
  return ids.map((id) => points.find((p) => p.id === id)?.position).filter(Boolean);
};
