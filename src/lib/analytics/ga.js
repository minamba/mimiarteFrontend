// Google Analytics 4 : chargé UNIQUEMENT après l'accord du visiteur, jamais avant.
// Pages vues envoyées à la main à chaque changement de page (site à page unique), IP anonymisée.
// Pages privées (page à jeton, paramètre privé, référent privé : privatePage.js) : ni script, ni gtag, ni envoi. Vérifié
// au plus bas niveau, au moment même du chargement ou de l'envoi, sur l'adresse réelle de la page.

import { isTokenPath, thirdPartyBlocked } from './privatePage';

let loadedId = null;

export const isGaLoaded = () => loadedId !== null;

// Pour les tests.
export const resetGa = () => { loadedId = null; };

export const loadGa = (measurementId) => {
  if (!measurementId || typeof window === 'undefined' || thirdPartyBlocked()) return false;
  window[`ga-disable-${measurementId}`] = false;
  if (loadedId === measurementId) return true;
  loadedId = measurementId;

  window.dataLayer = window.dataLayer || [];
  // gtag doit pousser l'objet « arguments » lui-même (attendu par gtag.js).
  window.gtag = function gtag() { window.dataLayer.push(arguments); };   // eslint-disable-line prefer-rest-params
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,          // envoyées à chaque changement de route
    anonymize_ip: true,
    allow_google_signals: false,    // pas de publicité personnalisée
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.dataset.mimiarteGa = measurementId;
  document.head.appendChild(script);
  return true;
};

export const gaPageView = (path) => {
  if (!loadedId || typeof window.gtag !== 'function' || thirdPartyBlocked() || isTokenPath(path)) return;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.origin + path,
    page_title: document.title,
  });
};

// Événements de vente, aux noms recommandés par GA4 (view_item, add_to_cart, begin_checkout, purchase).
const GA_EVENT_NAMES = { artwork_view: 'view_item', add_to_cart: 'add_to_cart', begin_checkout: 'begin_checkout', purchase: 'purchase' };

export const gaEvent = (name, { slug, value } = {}) => {
  const gaName = GA_EVENT_NAMES[name];
  if (!loadedId || !gaName || typeof window.gtag !== 'function' || thirdPartyBlocked()) return;
  window.gtag('event', gaName, {
    currency: 'EUR',
    ...(value ? { value } : {}),
    ...(slug ? { items: [{ item_id: slug }] } : {}),
  });
};

// Retrait du consentement : GA est coupé et ses cookies effacés.
export const disableGa = (measurementId) => {
  if (!measurementId || typeof window === 'undefined') return;
  window[`ga-disable-${measurementId}`] = true;
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => n === '_ga' || n.startsWith('_ga_') || n === '_gid')
    .forEach((name) => domains.forEach((d) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    }));
};
