import { splitLangPath } from '../i18n/languages';

// PAGES PRIVÉES : UNE SEULE RÈGLE pour tous les traceurs tiers (pixel Meta, Google Analytics, Microsoft Clarity).
// Règle de Min's (19/12/2026) : aucun traceur tiers sur /suivi, /avis/<jeton>, /desinscription, /commande/paiement-test
// (casse ignorée, avec ou sans préfixe de langue), ni sur une adresse qui porte un paramètre privé, ni sur une page
// ouverte depuis l'une d'elles (référent de même origine). Ce module ne dépend d'aucun traceur (pas de cycle d'import :
// pixel → tracker → ga) ; pixel.js réexporte isTokenPath, hasPrivateParam, hasPrivateReferrer et PRIVATE_PARAMS.

// Le vrai fbevents.js (et gtag.js, Clarity) joint l'adresse complète de la page : jamais de traceur sur une page dont
// l'adresse porte un jeton personnel (suivi de commande, avis, désinscription, paiement test).
// Casse ignorée : le routeur (react-router) affiche aussi /Suivi/<jeton>.
const TOKEN_PAGE = /^\/(suivi|avis)\/[^/]+|^\/desinscription(\/|$)|^\/commande\/paiement-test(\/|$)/i;
const rest = (path) => splitLangPath(path ?? '').rest;
/** Vrai pour une page dont l'adresse porte un jeton personnel, avec ou sans préfixe de langue (/en/suivi/x). */
export const isTokenPath = (path) => {
  const p = typeof path === 'string' ? path : '';
  return TOKEN_PAGE.test(rest(p)) || TOKEN_PAGE.test(p.replace(/^\/[a-z]{2}(?=\/)/i, ''));
};

// GARDE-FOU GÉNÉRAL : tant que l'adresse (?… ou #…) porte un de ces paramètres (casse ignorée), rien ne part chez un tiers.
export const PRIVATE_PARAMS = ['jeton', 'token', 'code', 'email', 'e-mail', 'mail'];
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

// GARDE-FOU DU RÉFÉRENT : en même origine, document.referrer est l'adresse COMPLÈTE de la page précédente (ex.
// /suivi/<jeton> ouverte, puis une œuvre dans un nouvel onglet) et ne change plus de toute la vie de la page : tiers
// refusés pour toute la page. Un référent d'une autre origine ne porte que l'origine : il passe.
const pageReferrer = () => (typeof document !== 'undefined' ? document.referrer || '' : '');
/** Vrai si le référent est de la même origine ET porte une page à jeton ou un paramètre privé (requête ou fragment). */
export const hasPrivateReferrer = (referrer = pageReferrer(), origin = typeof window !== 'undefined' ? window.location.origin : '') => {
  if (!referrer) return false;
  let url;
  try { url = new URL(referrer); } catch { return false; }
  if (url.origin !== origin) return false;
  return isTokenPath(url.pathname) || hasPrivateParam({ search: url.search, hash: url.hash });
};

/** Adresse privée : page à jeton OU paramètre privé (loc : window.location, URL ou { pathname, search, hash }). */
export const isPrivateUrl = (loc) => Boolean(loc) && (isTokenPath(loc.pathname) || hasPrivateParam(loc));

/** Vrai si AUCUN traceur tiers ne doit se charger ni envoyer maintenant : adresse réelle privée ou référent privé. */
export const thirdPartyBlocked = () =>
  typeof window === 'undefined' || isPrivateUrl(window.location) || hasPrivateReferrer();
