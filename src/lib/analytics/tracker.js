import { splitLangPath } from '../i18n/languages';
import { API_BASE_URL } from '../api/config';
import { gaEvent } from './ga';
import { pixelEvent } from './pixel';

// Mesure d'audience maison, sans cookie ni stockage dans le navigateur (exemptée de consentement, CNIL) :
// chaque page vue et chaque événement part vers l'Api, qui ne garde ni l'IP ni le navigateur.
//
// Événements prévus (à appeler depuis le code des commandes) :
//   trackEvent('artwork_view', { slug })          vue d'une œuvre (hors page œuvre, ex. dans l'exposition 3D)
//   trackEvent('add_to_cart', { slug, value })    envoyé automatiquement quand le panier grossit (AnalyticsTracker)
//   trackEvent('begin_checkout', { value })       début du paiement
//   trackEvent('purchase', { value, orderNumber, slugs })  achat confirmé (value = montant TTC en euros)
//   begin_checkout accepte aussi { slugs, numItems } (pixel Meta). Pixel : seulement après la case « Publicité ».

export const HIT_URL = `${API_BASE_URL}/api/analytics/hit`;
export const EVENTS = ['artwork_view', 'add_to_cart', 'begin_checkout', 'purchase'];

// Pages jamais comptées : administration et retour de connexion.
export const isExcludedPath = (path) =>
  !path || path === '/admin' || path.startsWith('/admin/') || path.startsWith('/auth/') || path === '/auth';

// Œuvre ou exposition affichée sur la page.
export const pageInfo = (path) => {
  const m = /^\/(artworks|expositions)\/([^/?#]+)\/?$/.exec(splitLangPath(path ?? '').rest);   // sans le préfixe de langue
  if (!m) return {};
  const slug = decodeURIComponent(m[2]).toLowerCase();
  return m[1] === 'artworks' ? { artworkSlug: slug } : { exhibitionSlug: slug };
};

// Paramètres de campagne de l'adresse d'arrivée.
export const readUtm = (search) => {
  const p = new URLSearchParams(search ?? '');
  const pick = (k) => (p.get(k) || '').trim().slice(0, 150) || undefined;
  return { utmSource: pick('utm_source'), utmMedium: pick('utm_medium'), utmCampaign: pick('utm_campaign') };
};

// État de la visite dans cet onglet (mémoire seulement : rien n'est écrit dans le navigateur).
const state = {
  landed: false,       // la page d'arrivée a-t-elle été envoyée ?
  excluded: false,     // membre de l'équipe connecté : pages marquées « staff » (comptées à part), aucun événement
  arrival: null,       // { referrer, utm… } capturés au chargement du site
};

// APPAREIL DE L'ÉQUIPE (demande de l'utilisateur, 2026-12-17) : dès qu'un membre de l'équipe (Admin, SuperAdmin, rôles
// personnalisés comme « Agents ») s'est connecté une fois sur ce navigateur, plus aucune visite n'en est comptée, même
// déconnecté (nouvel onglet, session expirée). Simple drapeau local, sans donnée personnelle ; « ?compter-mes-visites »
// dans l'adresse l'efface (pour tester la mesure soi-même).
const STAFF_DEVICE_KEY = 'mimiarte.appareil-equipe';
export const isStaffDevice = () => {
  try { return window.localStorage.getItem(STAFF_DEVICE_KEY) === '1'; } catch { return false; }
};
export const markStaffDevice = (on = true) => {
  try {
    if (on) window.localStorage.setItem(STAFF_DEVICE_KEY, '1');
    else window.localStorage.removeItem(STAFF_DEVICE_KEY);
  } catch { /* navigation privée */ }
};

// Membre de l'équipe connecté, ou appareil de l'équipe : ses visites ne sont pas comptées.
export const setTrackingExcluded = (excluded) => { state.excluded = Boolean(excluded) || isStaffDevice(); };

// Pour les tests.
export const resetTracker = () => { state.landed = false; state.excluded = false; state.arrival = null; };

const arrival = () => {
  if (!state.arrival) {
    state.arrival = {
      referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
      ...readUtm(typeof window !== 'undefined' ? window.location.search : ''),
    };
  }
  return state.arrival;
};

// Navigateur piloté par un programme (Puppeteer, Playwright, Selenium, Chrome headless… même déguisé en Chrome
// ordinaire) : signalé à l'Api, qui range la page dans le compteur « robots exclus » au lieu de la compter.
export const isAutomated = () => typeof navigator !== 'undefined' && navigator.webdriver === true;

const common = () => ({
  screenWidth: typeof window !== 'undefined' ? window.screen?.width || window.innerWidth || undefined : undefined,
  language: typeof navigator !== 'undefined' ? (navigator.language || '').slice(0, 10) || undefined : undefined,
  ...(isAutomated() ? { automated: true } : {}),
});

// Envoi sans attendre de réponse : sendBeacon (survit à la fermeture de la page), sinon fetch « keepalive ».
// Corps en text/plain : requête « simple », sans requête préalable CORS.
export const send = (payload) => {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      if (navigator.sendBeacon(HIT_URL, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return true;
    }
    if (typeof fetch === 'function') {
      fetch(HIT_URL, { method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' } })
        .catch(() => {});
      return true;
    }
  } catch {
    // La mesure ne doit jamais gêner la visite.
  }
  return false;
};

// Page vue. Le référent et les paramètres utm ne partent qu'avec la page d'arrivée.
// Équipe (connectée ou appareil marqué) : la page part marquée « staff », sans provenance ; l'Api la range dans le
// compteur « équipe exclue » (jamais dans les visiteurs). Renvoie true seulement pour une page comptée.
export const trackPageview = (path) => {
  if (isExcludedPath(path)) return false;
  if (state.excluded || isStaffDevice()) {
    send({ type: 'page', path, staff: true, ...common() });
    return false;
  }
  const landing = !state.landed;
  state.landed = true;
  const a = arrival();
  return send({
    type: 'page',
    path,
    landing,
    ...(landing ? { referrer: a.referrer, utmSource: a.utmSource, utmMedium: a.utmMedium, utmCampaign: a.utmCampaign } : {}),
    ...common(),
  });
};

// Événement (vue d'œuvre, ajout au panier, début de paiement, achat).
// data : { slug?, value? } — value en euros, pour l'achat.
export const trackEvent = (name, data = {}) => {
  if (state.excluded || isStaffDevice() || !EVENTS.includes(name)) return false;
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (isExcludedPath(path)) return false;
  const raw = Number(data.value);
  const value = Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : undefined;
  const slug = data.slug || pageInfo(path).artworkSlug;
  gaEvent(name, { slug, value });   // seulement si le visiteur a accepté Google Analytics
  // Pixel Meta : seulement si le visiteur a accepté la publicité ; liste blanche (aucune donnée personnelle).
  pixelEvent(name, { slug, value, slugs: data.slugs, numItems: data.numItems, orderNumber: data.orderNumber });
  return send({ type: 'event', name, path, slug, value, ...common() });
};
