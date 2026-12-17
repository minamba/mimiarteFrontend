import accountReducer, { initialState } from './accountReducer';
import {
  ACCOUNT_FETCH_SUCCESS, ACCOUNT_PREFS_FAILURE, ACCOUNT_PREFS_SUCCESS, savePreferences,
} from '../actions/accountActions';
import { AUTH_USER_LOADED, LOGOUT } from '../actions/authActions';

const profile = { email: 'camille@example.fr', firstName: 'Camille', offersEmail: false, emailConfirmed: true };
const loaded = accountReducer(initialState, { type: ACCOUNT_FETCH_SUCCESS, payload: profile, meta: { userId: 'u1' } });

test('la fiche chargée est rattachée au compte connecté', () => {
  expect(loaded).toMatchObject({ loaded: true, loading: false, userId: 'u1', profile });
});

test('le choix des offres s’affiche tout de suite et revient en arrière si l’enregistrement échoue', () => {
  const pending = accountReducer(loaded, savePreferences(true));
  expect(pending.profile.offersEmail).toBe(true);
  expect(pending.prefsSaving).toBe(true);

  const failed = accountReducer(pending, { type: ACCOUNT_PREFS_FAILURE, payload: { message: 'Erreur', previous: false } });
  expect(failed.profile.offersEmail).toBe(false);
  expect(failed.prefsError).toBe('Erreur');

  const saved = accountReducer(pending, { type: ACCOUNT_PREFS_SUCCESS, payload: { ...profile, offersEmail: true, offersEmailUpdatedAt: '2026-12-14T10:00:00Z' } });
  expect(saved).toMatchObject({ prefsSaving: false, prefsSaved: true });
  expect(saved.profile.offersEmailUpdatedAt).toBe('2026-12-14T10:00:00Z');
});

test('la fiche est effacée à la déconnexion ou si la session est vide', () => {
  expect(accountReducer(loaded, { type: LOGOUT })).toEqual(initialState);
  expect(accountReducer(loaded, { type: AUTH_USER_LOADED, payload: null })).toEqual(initialState);
  // Un simple renouvellement du jeton garde la fiche.
  expect(accountReducer(loaded, { type: AUTH_USER_LOADED, payload: { user: { id: 'u1' } } })).toBe(loaded);
});
