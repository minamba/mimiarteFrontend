import { installNavigationGuard } from './navigationGuard';

// Une page privée vit dans son propre document : toute navigation interne qui franchit la frontière « adresse privée »
// (entrée OU sortie) devient un vrai chargement (location.assign / replace / reload), sauf le NETTOYAGE par replaceState.

let nav;
let uninstall;
const origin = () => window.location.origin;

beforeEach(() => {
  window.history.replaceState(null, '', '/artworks/aube');   // avant la garde : adresse de départ
  nav = { assign: jest.fn(), replace: jest.fn(), reload: jest.fn() };
  uninstall = installNavigationGuard(window, nav);
});

afterEach(() => {
  uninstall();
  window.history.replaceState(null, '', '/');
});

test('entrée par pushState vers /suivi/x : l’adresse ne bouge pas, location.assign(cible)', () => {
  window.history.pushState({ idx: 1 }, '', '/suivi/x');
  expect(window.location.pathname).toBe('/artworks/aube');
  expect(nav.assign).toHaveBeenCalledWith(`${origin()}/suivi/x`);
});

test.each(['/en/Avis/x', '/desinscription?e=a', '/commande/paiement-test', '/artworks/aube?jeton=a', '/collections#token=a'])(
  'entrée par pushState vers %s : nouveau document', (url) => {
    window.history.pushState(null, '', url);
    expect(window.location.pathname).toBe('/artworks/aube');
    expect(nav.assign).toHaveBeenCalledTimes(1);
  },
);

test('entrée par replaceState vers /avis/x : location.replace(cible)', () => {
  window.history.replaceState(null, '', '/avis/x');
  expect(window.location.pathname).toBe('/artworks/aube');
  expect(nav.replace).toHaveBeenCalledWith(`${origin()}/avis/x`);
});

test('sortie par pushState de /suivi/x vers /artworks/aube : nouveau document (pas d’exception « nettoyage »)', () => {
  uninstall();
  window.history.replaceState(null, '', '/suivi/x');
  uninstall = installNavigationGuard(window, nav);
  window.history.pushState(null, '', '/artworks/aube');
  expect(window.location.pathname).toBe('/suivi/x');
  expect(nav.assign).toHaveBeenCalledWith(`${origin()}/artworks/aube`);
});

test('nettoyage par replaceState (privée → propre) : passe normalement, sans rechargement', () => {
  uninstall();
  window.history.replaceState(null, '', '/commande/merci?jeton=a&commande=A1');
  uninstall = installNavigationGuard(window, nav);
  window.history.replaceState({ commande: 'A1' }, '', '/commande/merci');
  expect(window.location.pathname).toBe('/commande/merci');
  expect(window.location.search).toBe('');
  expect(nav.replace).not.toHaveBeenCalled();
  expect(nav.assign).not.toHaveBeenCalled();
});

test('navigation qui ne franchit pas la frontière : pushState et replaceState normaux', () => {
  window.history.pushState(null, '', '/collections');
  expect(window.location.pathname).toBe('/collections');
  window.history.replaceState(null, '', '/expositions');
  expect(window.location.pathname).toBe('/expositions');
  window.history.pushState({ a: 1 }, '');   // état seul, sans adresse
  expect(window.location.pathname).toBe('/expositions');
  expect(nav.assign).not.toHaveBeenCalled();
  expect(nav.replace).not.toHaveBeenCalled();
});

test('d’une page à jeton à une autre (/suivi/x → /en/suivi/x) : pas de frontière franchie', () => {
  uninstall();
  window.history.replaceState(null, '', '/suivi/x');
  uninstall = installNavigationGuard(window, nav);
  window.history.replaceState(null, '', '/en/suivi/x');
  expect(window.location.pathname).toBe('/en/suivi/x');
  expect(nav.replace).not.toHaveBeenCalled();
});

test('popstate qui franchit la frontière : arrêté avant les autres écouteurs, puis location.reload()', () => {
  const router = jest.fn();
  window.addEventListener('popstate', router);
  // Retour arrière simulé : l'adresse est déjà /suivi/x quand popstate arrive.
  const push = Object.getPrototypeOf(window.history).pushState;
  push.call(window.history, null, '', '/suivi/x');
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  expect(nav.reload).toHaveBeenCalledTimes(1);
  expect(router).not.toHaveBeenCalled();
  window.removeEventListener('popstate', router);
});

test('popstate sans frontière franchie : le routeur le reçoit, pas de rechargement', () => {
  const router = jest.fn();
  window.addEventListener('popstate', router);
  window.history.pushState(null, '', '/collections');
  const push = Object.getPrototypeOf(window.history).pushState;
  push.call(window.history, null, '', '/artworks/aube');
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  expect(nav.reload).not.toHaveBeenCalled();
  expect(router).toHaveBeenCalledTimes(1);
  window.removeEventListener('popstate', router);
});

test('installée une seule fois par fenêtre', () => {
  const second = installNavigationGuard(window, { assign: jest.fn(), replace: jest.fn(), reload: jest.fn() });
  window.history.pushState(null, '', '/suivi/x');
  expect(nav.assign).toHaveBeenCalledTimes(1);
  second();
});
