// Cadrage d'une image : point de focus (x, y en %) + zoom, séparé pour ordinateur et téléphone.
// Le même calcul CSS est utilisé sur l'accueil et dans l'éditeur : l'aperçu est donc fidèle.
export const DEFAULT_FRAME = { x: 50, y: 50, zoom: 1 };
export const MOBILE_BREAKPOINT = 899;   // ≤ 899 px : cadrage « mobile » (même seuil que le hero)

// Cadrages par défaut du site quand l'image n'a jamais été recadrée.
export const DEFAULT_FRAMINGS = {
  hero: { desktop: { x: 65, y: 50, zoom: 1 }, mobile: { x: 74, y: 20, zoom: 1 } },
  card: { desktop: DEFAULT_FRAME, mobile: DEFAULT_FRAME },
  featured: { desktop: DEFAULT_FRAME, mobile: DEFAULT_FRAME },
  // Fond de la page de connexion : à garder identique à LoginBackgroundProvider (serveur d'identité)
  login: { desktop: { x: 35, y: 50, zoom: 1 }, mobile: { x: 22, y: 45, zoom: 1 } },
};

const clamp = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);

const normalizeFrame = (f, fallback = DEFAULT_FRAME) => ({
  x: clamp(f?.x, 0, 100, fallback.x),
  y: clamp(f?.y, 0, 100, fallback.y),
  zoom: clamp(f?.zoom, 1, 4, fallback.zoom),
});

export const normalizeFraming = (framing, fallback = DEFAULT_FRAMINGS.card) => ({
  desktop: normalizeFrame(framing?.desktop, fallback.desktop),
  mobile: normalizeFrame(framing?.mobile, fallback.mobile),
});

// Variables CSS lues par .framed (voir App.css).
export const framingVars = (framing, fallback) => {
  const f = normalizeFraming(framing, fallback);
  return {
    '--fx': `${f.desktop.x}%`, '--fy': `${f.desktop.y}%`, '--fz': f.desktop.zoom,
    '--mfx': `${f.mobile.x}%`, '--mfy': `${f.mobile.y}%`, '--mfz': f.mobile.zoom,
  };
};

// Variables d'un seul écran (zone de cadrage de l'éditeur).
export const frameVars = (frame) => {
  const f = normalizeFrame(frame);
  return {
    '--fx': `${f.x}%`, '--fy': `${f.y}%`, '--fz': f.zoom,
    '--mfx': `${f.x}%`, '--mfy': `${f.y}%`, '--mfz': f.zoom,
  };
};
