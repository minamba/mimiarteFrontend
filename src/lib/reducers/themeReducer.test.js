import themeReducer, { initialState } from './themeReducer';
import {
  THEME_SAVE_SUCCESS, THEME_SAVE_FAILURE, THEME_DELETE_REQUEST, THEME_DELETE_SUCCESS,
  THEME_DELETE_FAILURE, THEMES_FETCH_SUCCESS,
} from '../actions/themeActions';

const a = { id: 1, name: 'Marées d’ambre' };
const b = { id: 2, name: 'Forêt brumeuse' };

test('une création ajoute le thème en tête de liste avec un message', () => {
  const state = themeReducer({ ...initialState, items: [b] }, {
    type: THEME_SAVE_SUCCESS, payload: { theme: a, created: true },
  });
  expect(state.items).toEqual([a, b]);
  expect(state.success).toMatch(/créé/);
  expect(state.saving).toBe(false);
});

test('une modification remplace le thème existant sans doublon', () => {
  const updated = { ...a, name: 'Marées d’or' };
  const state = themeReducer({ ...initialState, items: [a, b] }, {
    type: THEME_SAVE_SUCCESS, payload: { theme: updated, created: false },
  });
  expect(state.items).toHaveLength(2);
  expect(state.items[0].name).toBe('Marées d’or');
  expect(state.success).toMatch(/modifié/);
});

test('une erreur d’enregistrement est conservée', () => {
  const state = themeReducer(initialState, { type: THEME_SAVE_FAILURE, payload: 'Un thème porte déjà ce nom.' });
  expect(state.saveError).toBe('Un thème porte déjà ce nom.');
});

test('la suppression retire le thème et libère deletingId', () => {
  let state = themeReducer({ ...initialState, items: [a, b] }, { type: THEME_DELETE_REQUEST, payload: 1 });
  expect(state.deletingId).toBe(1);
  state = themeReducer(state, { type: THEME_DELETE_SUCCESS, payload: 1 });
  expect(state.items).toEqual([b]);
  expect(state.deletingId).toBeNull();
  expect(state.success).toMatch(/supprimé/);
});

test('un échec de suppression garde le thème et affiche l’erreur', () => {
  const state = themeReducer({ ...initialState, items: [a], deletingId: 1 }, {
    type: THEME_DELETE_FAILURE, payload: 'Erreur',
  });
  expect(state.items).toEqual([a]);
  expect(state.deletingId).toBeNull();
  expect(state.error).toBe('Erreur');
});

test('le chargement remplit la liste', () => {
  const state = themeReducer(initialState, { type: THEMES_FETCH_SUCCESS, payload: [a, b] });
  expect(state.loaded).toBe(true);
  expect(state.items).toEqual([a, b]);
});
