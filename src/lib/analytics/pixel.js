import { splitLangPath } from '../i18n/languages';
import { isExcludedPath, isStaffDevice, pageInfo } from './tracker';

// PIXEL META (Facebook, Instagram) — chargé UNIQUEMENT après la case « Publicité (Meta) » du bandeau (consentement
// « marketing »), jamais pour l'équipe ni dans l'admin. Aucune donnée personnelle : pas d'Advanced Matching (init sans
// 2e argument), pas d'événements automatiques (autoConfig false), paramètres en liste blanche (identifiants d'œuvres,
// montants, nombre d'articles, numéro de commande pour la déduplication avec l'API Conversions).
// Site à page unique : fbq.disablePushState = true AVANT le script, sinon Meta enverrait lui-même un PageView à chaque
// changement d'adresse, en plus du nôtre (doublons).

export const PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const PIXEL_ID = /^\d{10,20}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,149}$/i;
const ORDER_NUMBER = /^[A-Za-z0-9-]{1,40}$/;
const COOKIES = ['_fbp', '_fbc'];
// Le vrai fbevents.js joint l'adresse complète de la page (paramètre dl) à chaque envoi : jamais de pixel sur une page
// dont l'adresse porte un jeton personnel (suivi de commande, avis, désinscription, paiement test). La confirmation
// (/commande/merci) n'envoie que Purchase, pas de PageView ; elle ôte d'abord le jeton de l'adresse (CheckoutDonePage).
// Casse ignorée : le routeur (react-router 6) affiche aussi /Suivi/<jeton>.
const TOKEN_PAGE = /^\/(suivi|avis)\/[^/]+|^\/desinscription(\/|$)|^\/commande\/paiement-test(\/|$)/i;
const NO_PAGEVIEW = /^\/commande\/merci(\/|$)/;
const rest = (path) => splitLangPath(path ?? '').rest;
/** Vrai pour une page dont l'adresse porte un jeton personnel, avec ou sans préfixe de langue (/en/suivi/x). */
export const isTokenPath = (path) => {
  const p = typeof path === 'string' ? path : '';
  return TOKEN_PAGE.test(rest(p)) || TOKEN_PAGE.test(p.replace(/^\/[a-z]{2}(?=\/)/i, ''));
};

// GARDE-FOU GÉNÉRAL : tant que l'adresse (?… ou #…) porte un de ces paramètres (casse ignorée), rien ne part chez Meta :
// ni script, ni PageView, ni événement. Le Purchase est mis en attente et part une fois l'adresse nettoyée.
export const PRIVATE_PARAMS = ['jeton', 'token', 'code', 'email', 'e-mail', 'mail'];
const WATCH_MS = 250;
const paramNames = (part) => {
  try { return [...new URLSearchParams(part).keys()]; } catch { return []; }
};
/** Vrai si l'adresse porte un paramètre de la liste noire, dans la requête ou dans le fragment (#a=b ou #/route?a=b). */
export const hasPrivateParam = (loc = typeof window !== 'undefined' ? window.location : null) => {
  if (!loc) return false;
  const hash = (loc.hash ?? '').replace(/^#/, '');
  const names = [...paramNames(loc.search ?? ''), ...paramNames(hash)];
  if (hash.includes('?')) names.push(...paramNames(hash.slice(hash.indexOf('?') + 1)));
  return names.some((n) => PRIVATE_PARAMS.includes(n.trim().toLowerCase()));
};

// GARDE-FOU DU RÉFÉRENT : le vrai fbevents.js joint aussi document.referrer (paramètre rl) à chaque envoi. En même
// origine, le navigateur y met l'adresse COMPLÈTE de la page précédente (ex. /suivi/<jeton> ouverte, puis une œuvre
// dans un nouvel onglet). Ce référent ne change plus de toute la vie de la page : pixel refusé pour toute la page
// (ni script, ni stub, ni envoi, ni mise en attente). Un référent d'une autre origine ne porte que l'origine : il passe.
const pageReferrer = () => (typeof document !== 'undefined' ? document.referrer || '' : '');
/** Vrai si le référent est de la même origine ET porte une page à jeton ou un paramètre privé (requête ou fragment). */
export const hasPrivateReferrer = (referrer = pageReferrer(), origin = typeof window !== 'undefined' ? window.location.origin : '') => {
  if (!referrer) return false;
  let url;
  try { url = new URL(referrer); } catch { return false; }
  if (url.origin !== origin) return false;
  return isTokenPath(url.pathname) || hasPrivateParam({ search: url.search, hash: url.hash });
};

// Noms d'événements Meta pour les événements du suivi central (tracker.trackEvent).
const PIXEL_EVENTS = {
  artwork_view: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
};

// pendingLoad : identifiant à charger dès que l'adresse est propre ; pending : Purchase en attente (un par commande).
const state = { loadedId: null, granted: false, lastPath: null, pendingLoad: null, pending: [], timer: null };
const stopWatch = () => { if (state.timer) clearInterval(state.timer); state.timer = null; };
const clearPending = () => { stopWatch(); state.pendingLoad = null; state.pending = []; };

export const isPixelActive = () => state.loadedId !== null && state.granted && typeof window.fbq === 'function';

// Pour les tests.
export const resetPixel = () => { clearPending(); state.loadedId = null; state.granted = false; state.lastPath = null; };

const currentPath = () => (typeof window !== 'undefined' ? window.location.pathname : '/');
const excluded = (path) => isStaffDevice() || isExcludedPath(path) || isTokenPath(path) || hasPrivateReferrer();

// Stub officiel de Meta : les appels faits avant l'arrivée du script sont mis en file et rejoués par lui.
const installStub = () => {
  if (typeof window.fbq === 'function') return;
  const n = function fbq() {
    // eslint-disable-next-line prefer-rest-params
    if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments);
  };
  window.fbq = n;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
};

/**
 * Charge le pixel si et seulement si consent.marketing === true (une seule fois par page).
 * Retourne true si le pixel est actif après l'appel.
 */
export const loadPixel = (pixelId, consent) => {
  if (typeof window === 'undefined' || consent?.marketing !== true) return false;
  const id = (pixelId || '').toString().trim();
  if (!PIXEL_ID.test(id) || excluded(currentPath())) return false;
  if (state.loadedId) {
    if (state.loadedId !== id) return false;
    if (state.granted) return true;
  }
  if (hasPrivateParam()) {   // adresse à jeton : ni script ni accord maintenant ; chargé dès que l'adresse est propre
    state.pendingLoad = id;
    watchUrl();
    return false;
  }
  if (state.loadedId) { window.fbq('consent', 'grant'); state.granted = true; return true; }
  installStub();
  window.fbq.disablePushState = true;          // AVANT le script : pas de PageView automatique sur les routes
  window.fbq('set', 'autoConfig', false, id);  // pas d'événements automatiques (boutons, formulaires)
  window.fbq('consent', 'grant');
  window.fbq('init', id);                      // sans 2e argument : pas d'Advanced Matching
  const script = document.createElement('script');
  script.async = true;
  script.src = PIXEL_SCRIPT_SRC;
  script.dataset.mimiartePixel = id;
  document.head.appendChild(script);
  state.loadedId = id;
  state.granted = true;
  return true;
};

/** Retrait du consentement : plus aucun envoi, cookies _fbp et _fbc effacés. */
export const disablePixel = () => {
  if (typeof window === 'undefined') return;
  clearPending();
  if (state.loadedId && typeof window.fbq === 'function' && state.granted) window.fbq('consent', 'revoke');
  state.granted = false;
  state.lastPath = null;
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => COOKIES.includes(n))
    .forEach((name) => domains.forEach((d) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    }));
};

const money = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
};
const contentIds = (slugs) => [...new Set((Array.isArray(slugs) ? slugs : [])
  .filter((s) => typeof s === 'string' && SLUG.test(s)).map((s) => s.toLowerCase()))].slice(0, 50);

/**
 * Événement de vente (appelé par le suivi central, seul point d'appel). data ne passe que par une liste blanche :
 * { slug?, slugs?, value?, numItems?, orderNumber? } — rien d'autre n'est jamais lu.
 */
export const pixelEvent = (name, data = {}) => {
  const fbName = PIXEL_EVENTS[name];
  if (!fbName) return false;
  if (hasPrivateParam()) {
    // Purchase en attente (pas perdu, pas en double : un seul par numéro de commande), seulement si le pixel est
    // accepté (actif ou en attente de chargement). Les autres événements ne partent pas.
    if (name === 'purchase' && (isPixelActive() || state.pendingLoad) && !excluded(currentPath())) {
      const key = data.orderNumber != null ? String(data.orderNumber) : '';
      const { slug, slugs, value, numItems, orderNumber } = data;
      if (!state.pending.some((p) => p.key === key)) state.pending.push({ key, name, data: { slug, slugs, value, numItems, orderNumber } });
      watchUrl();
    }
    return false;
  }
  if (state.pendingLoad) flushPixelPending();   // adresse déjà propre, chargement différé pas encore fait : maintenant
  if (!isPixelActive() || excluded(currentPath())) return false;
  const ids = contentIds(data.slugs ?? (data.slug ? [data.slug] : []));
  const value = money(data.value);
  const params = {};
  if (ids.length) params.content_ids = ids;
  if (name === 'begin_checkout') {
    const n = Math.trunc(Number(data.numItems));
    if (Number.isFinite(n) && n > 0) params.num_items = n;
  } else if (ids.length) {
    params.content_type = 'product';
  }
  if (value !== undefined) params.value = value;   // prix inconnu : pas de value (jamais 0)
  params.currency = 'EUR';
  const orderNumber = data.orderNumber != null ? String(data.orderNumber) : '';
  if (name === 'purchase' && ORDER_NUMBER.test(orderNumber)) {
    window.fbq('track', fbName, params, { eventID: orderNumber });
  } else {
    window.fbq('track', fbName, params);
  }
  return true;
};

/**
 * Page vue (à chaque changement de route, et pour la page en cours au moment du consentement).
 * Une seule fois par adresse consécutive ; sur une page d'œuvre, ViewContent suit (sans prix : pas de value).
 */
export const pixelPageView = (path = currentPath()) => {
  if (state.pendingLoad && !hasPrivateParam()) flushPixelPending();
  if (!isPixelActive() || !path || hasPrivateParam() || excluded(path) || NO_PAGEVIEW.test(rest(path)) || state.lastPath === path) return false;
  state.lastPath = path;
  window.fbq('track', 'PageView');
  const { artworkSlug } = pageInfo(path);
  if (artworkSlug) pixelEvent('artwork_view', { slug: artworkSlug });
  return true;
};

/**
 * Adresse redevenue propre : charge le pixel mis en attente (puis PageView de la page en cours, comme au consentement)
 * et envoie les Purchase en attente, une seule fois. Appelé par la surveillance de l'adresse ; sans effet sinon.
 */
export const flushPixelPending = () => {
  if (typeof window === 'undefined' || hasPrivateParam()) return false;
  const id = state.pendingLoad;
  const events = state.pending;
  clearPending();
  if (id && loadPixel(id, { marketing: true })) pixelPageView(currentPath());
  events.forEach((e) => pixelEvent(e.name, e.data));
  return true;
};

// Surveillance légère de l'adresse (le nettoyage passe par history.replaceState, sans événement du navigateur).
function watchUrl() {
  if (state.timer || typeof window === 'undefined') return;
  state.timer = setInterval(() => { if (!hasPrivateParam()) flushPixelPending(); }, WATCH_MS);
}
