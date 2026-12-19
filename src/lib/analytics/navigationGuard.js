import { isPrivateUrl } from './privatePage';

// UNE PAGE PRIVÉE VIT DANS SON PROPRE DOCUMENT (règle de Min's, 19/12/2026).
// Un traceur tiers déjà chargé (Google Analytics, Clarity, pixel Meta) lit l'adresse et le contenu de la page tant que
// le document vit : on ne compte sur aucune « pause » de leurs scripts. Toute navigation interne qui franchit la
// frontière « adresse privée » (page à jeton ou paramètre privé : privatePage.isPrivateUrl), dans un sens ou dans
// l'autre, devient un VRAI chargement de page :
// - history.pushState → location.assign(cible) ; history.replaceState → location.replace(cible) ;
//   exception : replaceState qui NETTOIE l'adresse actuelle (privée → propre, ex. confirmation de commande) passe
//   normalement, l'entrée privée disparaît de l'historique ;
// - popstate qui franchit la frontière (retour arrière, fragment tapé) : arrêté avant le routeur et les tiers
//   (écouteur en capture posé en premier), puis location.reload().
// Installé dans index.js AVANT le rendu, donc avant tout script tiers (qui enveloppera notre version).

const resolve = (win, url) => {
  try { return new URL(url == null ? win.location.href : String(url), win.location.href); } catch { return null; }
};

/**
 * Installe la garde (une seule fois par fenêtre). nav : { assign, replace, reload } (tests) ; par défaut win.location.
 * Retourne la fonction qui la retire (tests).
 */
export const installNavigationGuard = (win = typeof window !== 'undefined' ? window : null, nav = null) => {
  if (!win || !win.history || win.__mimiarteNavGuard) return () => {};
  const go = nav ?? {
    assign: (href) => win.location.assign(href),
    replace: (href) => win.location.replace(href),
    reload: () => win.location.reload(),
  };
  const { history } = win;
  const originalPush = history.pushState;
  const originalReplace = history.replaceState;
  let lastHref = win.location.href;

  // Vrai si la cible (même origine) et l'adresse actuelle sont de part et d'autre de la frontière.
  const crosses = (target) => target && target.origin === win.location.origin
    && isPrivateUrl(target) !== isPrivateUrl(win.location);

  history.pushState = function pushState(state, title, url) {
    const target = resolve(win, url);
    if (crosses(target)) { go.assign(target.href); return undefined; }
    const r = originalPush.apply(this, arguments);   // eslint-disable-line prefer-rest-params
    lastHref = win.location.href;
    return r;
  };
  history.replaceState = function replaceState(state, title, url) {
    const target = resolve(win, url);
    const cleaning = target && isPrivateUrl(win.location) && !isPrivateUrl(target);
    if (crosses(target) && !cleaning) { go.replace(target.href); return undefined; }
    const r = originalReplace.apply(this, arguments);   // eslint-disable-line prefer-rest-params
    lastHref = win.location.href;
    return r;
  };

  const onPopState = (event) => {
    const before = resolve(win, lastHref);
    const now = win.location;
    if (before && isPrivateUrl(before) !== isPrivateUrl(now)) {
      event.stopImmediatePropagation();
      go.reload();
      return;
    }
    lastHref = now.href;
  };
  win.addEventListener('popstate', onPopState, true);
  win.__mimiarteNavGuard = true;

  return () => {
    history.pushState = originalPush;
    history.replaceState = originalReplace;
    win.removeEventListener('popstate', onPopState, true);
    delete win.__mimiarteNavGuard;
  };
};
