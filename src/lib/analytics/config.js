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

// Pour les tests.
export const resetGaMeasurementId = () => { pending = null; pendingClarity = null; };
