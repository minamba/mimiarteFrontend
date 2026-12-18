import { getAnalyticsConfig } from '../api/analyticsApi';

// Identifiant Google Analytics 4 : REACT_APP_GA_ID au build, sinon le réglage « Analytics:GoogleMeasurementId » de l'Api.
// Lu une seule fois par chargement de page. null : Google Analytics désactivé (ni script, ni bandeau).
let pending = null;

export const loadGaMeasurementId = () => {
  const fromEnv = (process.env.REACT_APP_GA_ID || '').trim();
  if (fromEnv) return Promise.resolve(fromEnv);
  if (!pending) {
    pending = getAnalyticsConfig()
      .then(({ data }) => (data?.googleMeasurementId || '').trim() || null)
      .catch(() => null);
  }
  return pending;
};

// Identifiant Microsoft Clarity (réglage « Analytics:ClarityProjectId » de l'Api), même lecture que Google Analytics.
let pendingClarity = null;
export const loadClarityProjectId = () => {
  if (!pendingClarity) {
    pendingClarity = getAnalyticsConfig()
      .then(({ data }) => (data?.clarityProjectId || '').trim() || null)
      .catch(() => null);
  }
  return pendingClarity;
};

// Identifiant du pixel Meta (publicité) : REACT_APP_META_PIXEL_ID au build (identifiant public, comme REACT_APP_GA_ID),
// sinon « metaPixelId » de l'Api s'il existe un jour. Uniquement des chiffres (10 à 20) : sinon pixel désactivé (null).
export const META_PIXEL_ID_PATTERN = /^\d{10,20}$/;
const validPixelId = (raw) => {
  const id = (raw || '').toString().trim();
  return META_PIXEL_ID_PATTERN.test(id) ? id : null;
};
let pendingPixel = null;
export const loadMetaPixelId = () => {
  const fromEnv = (process.env.REACT_APP_META_PIXEL_ID || '').trim();
  if (fromEnv) return Promise.resolve(validPixelId(fromEnv));
  if (!pendingPixel) {
    pendingPixel = getAnalyticsConfig()
      .then(({ data }) => validPixelId(data?.metaPixelId))
      .catch(() => null);
  }
  return pendingPixel;
};

// Pour les tests.
export const resetGaMeasurementId = () => { pending = null; pendingClarity = null; pendingPixel = null; };
