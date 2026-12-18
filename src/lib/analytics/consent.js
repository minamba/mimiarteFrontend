// Consentement aux cookies : « analytics » (Google Analytics + Microsoft Clarity) et « marketing » (pixel Meta).
// La mesure maison n'en a pas besoin. Le choix est gardé 6 mois dans le navigateur (recommandation CNIL), puis redemandé.

export const CONSENT_KEY = 'mimiarte.cookies';
export const CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;   // ~6 mois
export const OPEN_EVENT = 'mimiarte:cookies-open';
export const CHANGE_EVENT = 'mimiarte:cookies-change';

// { analytics: bool, marketing: bool, date: '2026-12-15T…' } ou null si aucun choix valide.
// Choix enregistré avant la case « Publicité » (pas de « marketing » booléen) : marketing = false et legacy = true
// (le bandeau se rouvre une fois ; Google Analytics et Clarity gardent l'ancien choix en attendant).
export const readConsent = (now = Date.now()) => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONSENT_KEY));
    if (!saved || typeof saved.analytics !== 'boolean' || !saved.date) return null;
    const age = now - new Date(saved.date).getTime();
    if (!Number.isFinite(age) || age < 0 || age > CONSENT_MAX_AGE_MS) return null;
    if (typeof saved.marketing !== 'boolean') return { analytics: saved.analytics, marketing: false, date: saved.date, legacy: true };
    return { analytics: saved.analytics, marketing: saved.marketing, date: saved.date };
  } catch {
    return null;
  }
};

// saveConsent(analytics, marketing) : marketing vaut false s'il n'est pas donné (jamais de publicité par défaut).
export const saveConsent = (analytics, marketing = false, now = new Date()) => {
  const value = { analytics: Boolean(analytics), marketing: marketing === true, date: now.toISOString() };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut pour cette page seulement.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: value }));
  return value;
};

export const hasAnalyticsConsent = () => readConsent()?.analytics === true;
export const hasMarketingConsent = () => readConsent()?.marketing === true;

// Rouvre le bandeau (lien « Gérer les cookies » du pied de page).
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));
