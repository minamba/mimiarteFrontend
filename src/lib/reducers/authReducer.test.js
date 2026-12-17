import authReducer, { initialState, isAdmin } from './authReducer';
import { AUTH_USER_LOADED, AUTH_FAILURE, LOGOUT } from '../actions/authActions';

const future = new Date(Date.now() + 3600_000).toISOString();
const past = new Date(Date.now() - 1000).toISOString();

test('isAdmin exige un jeton valide, non expiré, avec le rôle Admin', () => {
  expect(isAdmin({ accessToken: 't', expiresAt: future, user: { roles: ['SuperAdmin', 'Admin'] } })).toBe(true);
  expect(isAdmin({ accessToken: 't', expiresAt: past, user: { roles: ['Admin'] } })).toBe(false);
  expect(isAdmin({ accessToken: 't', expiresAt: future, user: { roles: ['Customer'] } })).toBe(false);
  expect(isAdmin({ accessToken: null, expiresAt: future, user: null })).toBe(false);
});

test('la session chargée marque l’état comme initialisé et retient la page de retour', () => {
  const state = authReducer(initialState, {
    type: AUTH_USER_LOADED,
    payload: { accessToken: 't', expiresAt: future, user: { email: 'ceo@mimiarte.com', roles: ['Admin'] } },
    meta: { returnTo: '/admin/themes' },
  });
  expect(state.initialized).toBe(true);
  expect(isAdmin(state)).toBe(true);
  expect(state.returnTo).toBe('/admin/themes');
});

test('aucune session : initialisé mais non connecté', () => {
  const state = authReducer(initialState, { type: AUTH_USER_LOADED, payload: null });
  expect(state.initialized).toBe(true);
  expect(state.accessToken).toBeNull();
});

test('déconnexion avec message', () => {
  const logged = authReducer(initialState, {
    type: AUTH_USER_LOADED, payload: { accessToken: 't', expiresAt: future, user: { roles: ['Admin'] } },
  });
  const state = authReducer(logged, { type: LOGOUT, payload: 'Votre session a expiré.' });
  expect(state.accessToken).toBeNull();
  expect(state.notice).toBe('Votre session a expiré.');
  expect(state.initialized).toBe(true);
});

test('un échec de connexion conserve le message', () => {
  const state = authReducer(initialState, { type: AUTH_FAILURE, payload: 'Impossible de joindre le serveur de connexion.' });
  expect(state.error).toBe('Impossible de joindre le serveur de connexion.');
  expect(state.initialized).toBe(true);
});

test('la déconnexion volontaire ne vide pas la session avant la redirection', () => {
  const logged = authReducer(initialState, {
    type: 'AUTH_USER_LOADED', payload: { accessToken: 't', expiresAt: future, user: { roles: ['Admin'] } },
  });
  const state = authReducer(logged, { type: 'SIGNOUT' });
  expect(state.signingOut).toBe(true);
  expect(isAdmin(state)).toBe(true);   // pas de retour automatique vers la connexion
});
