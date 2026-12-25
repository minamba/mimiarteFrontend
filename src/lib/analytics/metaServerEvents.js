import { API_BASE_URL } from '../api/config';
import { splitLangPath } from '../i18n/languages';
import { hasMarketingConsent } from './consent';
import { isPixelActive } from './pixel';
import { thirdPartyBlocked } from './privatePage';
import { isExcludedPath, isStaffDevice } from './tracker';

// API CONVERSIONS META : double, par notre serveur, des événements du pixel, avec le MÊME eventID des deux côtés (Meta ne
// compte alors l'événement qu'une fois). Mêmes conditions que le pixel : case « Publicité (Meta) » acceptée, pixel actif,
// jamais pour l'équipe, dans l'admin, ni sur une page privée. Purchase ne passe JAMAIS ici : le serveur l'envoie lui-même
// à la confirmation du paiement, avec le numéro de commande pour eventID (comme le pixel).

export const META_EVENTS_URL = `${API_BASE_URL}/api/meta/events`;
const CHECKOUT_URL = `${API_BASE_URL}/api/checkout`;
const SERVER_EVENTS = ['ViewContent', 'AddToCart', 'InitiateCheckout'];
const EVENT_ID = /^[A-Za-z0-9._:-]{1,100}$/;
// Confirmation de commande : son lien porte un jeton ; seul le Purchase du pixel y part.
const CONFIRMATION_PAGE = /^\/commande\/merci(\/|$)/i;

const randomPart = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;   // navigateur ancien ou page non sécurisée
};

/** Identifiant unique d'un événement, commun au pixel et au serveur : « addtocart-<uuid> ». */
export const newMetaEventId = (name) => `${String(name).toLowerCase()}-${randomPart()}`;

/** Case « Publicité (Meta) » acceptée : le choix enregistré par le bandeau, celui qui charge le pixel. */
export const hasAdsConsent = () => hasMarketingConsent();

/** Vrai si un envoi au serveur est permis maintenant, sur cette page. */
export const canSendToServer = () => {
  if (typeof window === 'undefined' || !hasAdsConsent() || !isPixelActive() || thirdPartyBlocked()) return false;
  const { pathname } = window.location;
  return !isStaffDevice() && !isExcludedPath(pathname) && !CONFIRMATION_PAGE.test(splitLangPath(pathname).rest);
};

/** En-têtes lus par le serveur ; {} si l'envoi n'est pas permis. Adresse de la page sans requête ni ancre. */
export const metaHeaders = () => (canSendToServer()
  ? { 'X-Meta-Consent': '1', 'X-Meta-Source-Url': window.location.origin + window.location.pathname }
  : {});

/**
 * Envoie au serveur le double d'un événement du pixel, sans attendre la réponse ni signaler d'erreur.
 * data : les paramètres donnés à fbq (content_ids, value, currency, num_items), rien d'autre n'est lu.
 */
export const sendServerEvent = (name, eventId, data = {}) => {
  if (!SERVER_EVENTS.includes(name) || !EVENT_ID.test(eventId) || !canSendToServer()) return false;
  try {
    fetch(META_EVENTS_URL, {
      method: 'POST',
      keepalive: true,   // part même si la page se ferme (redirection vers le paiement)
      headers: { 'Content-Type': 'application/json', ...metaHeaders() },
      body: JSON.stringify({
        eventName: name, eventId, contentIds: data.content_ids, value: data.value, currency: data.currency, numItems: data.num_items,
      }),
    }).catch(() => {});
    return true;
  } catch {
    return false;   // la mesure ne doit jamais gêner la visite
  }
};

/**
 * Intercepteur axios (branché dans http.js) : la création du paiement, et elle seule, porte metaHeaders(). Le serveur garde
 * ainsi le contexte du visiteur pour le Purchase envoyé à la confirmation du paiement.
 */
export const addMetaHeadersToCheckout = (config) => {
  if (config.method?.toLowerCase() === 'post' && config.url === CHECKOUT_URL) Object.assign(config.headers, metaHeaders());
  return config;
};
