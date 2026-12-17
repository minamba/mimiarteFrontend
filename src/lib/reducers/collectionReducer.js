import {
  COLLECTIONS_FETCH_REQUEST, COLLECTIONS_FETCH_SUCCESS, COLLECTIONS_FETCH_FAILURE,
  COLLECTION_SAVE_REQUEST, COLLECTION_SAVE_SUCCESS, COLLECTION_SAVE_FAILURE,
  COLLECTION_DELETE_REQUEST, COLLECTION_DELETE_SUCCESS, COLLECTION_DELETE_FAILURE,
  COLLECTIONS_REORDER_REQUEST, COLLECTIONS_REORDER_FAILURE, COLLECTION_RESET,
} from '../actions/collectionActions';
import { COLLECTION_UPDATED } from '../actions/mediaActions';

export const initialState = {
  items: [], loaded: false, loading: false, error: null,
  saving: false, saveError: null, success: null, deletingId: null,
};

const byOrder = (ids, items) => ids.map((id) => items.find((c) => c.id === id)).filter(Boolean)
  .concat(items.filter((c) => !ids.includes(c.id)))
  .map((c, i) => ({ ...c, sortOrder: i + 1 }));

export default function collectionReducer(state = initialState, action) {
  switch (action.type) {
    case COLLECTIONS_FETCH_REQUEST: return { ...state, loading: true, error: null };
    case COLLECTIONS_FETCH_SUCCESS: return { ...state, loading: false, loaded: true, items: action.payload };
    case COLLECTIONS_FETCH_FAILURE: return { ...state, loading: false, error: action.payload };
    case COLLECTION_UPDATED:
      return { ...state, items: state.items.map((c) => (c.id === action.payload.id ? action.payload : c)) };

    case COLLECTION_SAVE_REQUEST: return { ...state, saving: true, saveError: null, success: null };
    case COLLECTION_SAVE_SUCCESS: {
      const { collection, created } = action.payload;
      // Nouvelle collection : en tête, les autres reculent d'une place (même règle que le serveur).
      const items = created
        ? [collection, ...state.items.map((c) => ({ ...c, sortOrder: (c.sortOrder ?? 0) + 1 }))]
        : state.items.map((c) => (c.id === collection.id ? collection : c));
      return {
        ...state, saving: false, items,
        success: created ? `Collection « ${collection.name} » créée.` : `Collection « ${collection.name} » modifiée.`,
      };
    }
    case COLLECTION_SAVE_FAILURE: return { ...state, saving: false, saveError: action.payload };

    case COLLECTION_DELETE_REQUEST: return { ...state, deletingId: action.payload, error: null, success: null };
    case COLLECTION_DELETE_SUCCESS: {
      const removed = state.items.find((c) => c.id === action.payload);
      return {
        ...state, deletingId: null,
        items: state.items.filter((c) => c.id !== action.payload),
        success: `Collection « ${removed?.name ?? ''} » supprimée.`,
      };
    }
    case COLLECTION_DELETE_FAILURE: return { ...state, deletingId: null, error: action.payload };

    case COLLECTIONS_REORDER_REQUEST: return { ...state, error: null, items: byOrder(action.payload.ids, state.items) };
    case COLLECTIONS_REORDER_FAILURE: return { ...state, items: action.payload.previous, error: action.payload.message };

    case COLLECTION_RESET: return { ...state, saveError: null, success: null, error: null };
    default: return state;
  }
}
