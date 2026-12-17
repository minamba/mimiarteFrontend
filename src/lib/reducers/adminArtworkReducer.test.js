import adminArtworkReducer, { initialState, sortArtworks } from './adminArtworkReducer';
import collectionReducer, { initialState as collectionState } from './collectionReducer';
import {
  ADMIN_ARTWORK_SAVE_SUCCESS, ADMIN_ARTWORK_SAVE_FAILURE, ADMIN_ARTWORKS_REORDER_REQUEST,
  ADMIN_ARTWORKS_REORDER_FAILURE, ADMIN_ARTWORK_UPDATED,
} from '../actions/adminArtworkActions';
import { reorderCollections, COLLECTIONS_REORDER_FAILURE } from '../actions/collectionActions';

const a = { id: 1, collectionId: 7, title: 'Lumière du soir', sortOrder: 1, isPublished: true };
const b = { id: 2, collectionId: 7, title: 'Dunes d’or', sortOrder: 2, isPublished: false };
const c = { id: 3, collectionId: 2, title: 'Écume', sortOrder: 1, isPublished: true };

test('une œuvre créée est ajoutée à la liste avec un message', () => {
  const state = adminArtworkReducer({ ...initialState, items: [a] }, {
    type: ADMIN_ARTWORK_SAVE_SUCCESS, payload: { artwork: b, created: true },
  });
  expect(state.items).toEqual([a, b]);
  expect(state.lastSavedId).toBe(2);
  expect(state.success).toMatch(/créée/);
});

test('une œuvre créée mais dont l’image a échoué reste dans la liste, avec l’erreur', () => {
  const state = adminArtworkReducer({ ...initialState, saving: true }, {
    type: ADMIN_ARTWORK_SAVE_FAILURE, payload: { artwork: b, message: 'Image invalide' },
  });
  expect(state.items).toEqual([b]);
  expect(state.saveError).toBe('Image invalide');
  expect(state.lastSavedId).toBe(2);
  expect(state.saving).toBe(false);
});

test('la mise en ligne rapide remplace l’œuvre et annonce son nouvel état', () => {
  const state = adminArtworkReducer({ ...initialState, items: [a, b], publishingId: 2 }, {
    type: ADMIN_ARTWORK_UPDATED, payload: { ...b, isPublished: true },
  });
  expect(state.items[1].isPublished).toBe(true);
  expect(state.publishingId).toBeNull();
  expect(state.success).toMatch(/en ligne/);
});

test('le tri des œuvres change l’ordre tout de suite, et revient en arrière si l’API refuse', () => {
  const items = [a, b, c];
  const moved = adminArtworkReducer({ ...initialState, items }, {
    type: ADMIN_ARTWORKS_REORDER_REQUEST, payload: { collectionId: 7, ids: [2, 1], previous: items },
  });
  expect(sortArtworks(moved.items).filter((x) => x.collectionId === 7).map((x) => x.id)).toEqual([2, 1]);
  expect(moved.items.find((x) => x.id === 3).sortOrder).toBe(1);   // autre collection inchangée

  const back = adminArtworkReducer(moved, { type: ADMIN_ARTWORKS_REORDER_FAILURE, payload: { previous: items, message: 'Refusé' } });
  expect(back.items).toBe(items);
  expect(back.error).toBe('Refusé');
});

test('le tri des collections renumérote dans le nouvel ordre et se rétablit en cas d’échec', () => {
  const x = { id: 1, name: 'Abstrait', sortOrder: 1 };
  const y = { id: 2, name: 'Horizons', sortOrder: 2 };
  const items = [x, y];
  const moved = collectionReducer({ ...collectionState, items }, reorderCollections([2, 1], items));
  expect(moved.items.map((i) => [i.id, i.sortOrder])).toEqual([[2, 1], [1, 2]]);
  const back = collectionReducer(moved, { type: COLLECTIONS_REORDER_FAILURE, payload: { previous: items, message: 'Refusé' } });
  expect(back.items).toBe(items);
});
