// Consentement aux cookies de mesure (Google Analytics). La mesure maison n'en a pas besoin.
// Le choix est gardé 6 mois dans le navigateur (recommandation CNIL), puis redemandé.

export const CONSENT_KEY = 'mimiarte.cookies';
export const CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;   // ~6 mois
export const OPEN_EVENT = 'mimiarte:cookies-open';
export const CHANGE_EVENT = 'mimiarte:cookies-change';

// { analytics: true | false, date: '2026-12-15T…' } ou null si aucun choix valide.
export const readConsent = (now = Date.now()) => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONSENT_KEY));
    if (!saved || typeof saved.analytics !== 'boolean' || !saved.date) return null;
    const age = now - new Date(saved.date).getTime();
    if (!Number.isFinite(age) || age < 0 || age > CONSENT_MAX_AGE_MS) return null;
    return saved;
  } catch {
    return null;
  }
};

export const saveConsent = (analytics, now = new Date()) => {
  const value = { analytics: Boolean(analytics), date: now.toISOString() };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut pour cette page seulement.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: value }));
  return value;
};

export const hasAnalyticsConsent = () => readConsent()?.analytics === true;

// Rouvre le bandeau (lien « Gérer les cookies » du pied de page).
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));
