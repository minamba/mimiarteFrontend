import {
  ADMIN_ARTWORKS_FETCH_REQUEST, ADMIN_ARTWORKS_FETCH_SUCCESS, ADMIN_ARTWORKS_FETCH_FAILURE,
  ADMIN_ARTWORK_SAVE_REQUEST, ADMIN_ARTWORK_SAVE_SUCCESS, ADMIN_ARTWORK_SAVE_FAILURE,
  ADMIN_ARTWORK_PUBLISH_REQUEST, ADMIN_ARTWORK_UPDATED, ADMIN_ARTWORK_REPLACED, ADMIN_ARTWORK_FAILURE,
  ADMIN_ARTWORK_DELETE_REQUEST, ADMIN_ARTWORK_DELETE_SUCCESS, ADMIN_ARTWORK_DELETE_FAILURE,
  ADMIN_ARTWORKS_REORDER_REQUEST, ADMIN_ARTWORKS_REORDER_FAILURE, ADMIN_ARTWORK_RESET,
} from '../actions/adminArtworkActions';

export const initialState = {
  items: [], loaded: false, loading: false,
  error: null,          // erreur de la liste (chargement, suppression, tri, publication)
  saving: false, saveError: null,
  success: null,        // message de confirmation
  lastSavedId: null,    // dernière œuvre enregistrée (même partiellement : ex. créée mais image refusée)
  deletingId: null,
  publishingId: null,
};

const upsert = (items, artwork) => (items.some((a) => a.id === artwork.id)
  ? items.map((a) => (a.id === artwork.id ? artwork : a))
  : [...items, artwork]);

export default function adminArtworkReducer(state = initialState, action) {
  switch (action.type) {
    case ADMIN_ARTWORKS_FETCH_REQUEST: return { ...state, loading: true, error: null };
    case ADMIN_ARTWORKS_FETCH_SUCCESS: return { ...state, loading: false, loaded: true, items: action.payload };
    case ADMIN_ARTWORKS_FETCH_FAILURE: return { ...state, loading: false, error: action.payload };

    case ADMIN_ARTWORK_SAVE_REQUEST: return { ...state, saving: true, saveError: null, success: null, lastSavedId: null };
    case ADMIN_ARTWORK_SAVE_SUCCESS: {
      const { artwork, created } = action.payload;
      return {
        ...state, saving: false, items: upsert(state.items, artwork), lastSavedId: artwork.id,
        success: created ? `Œuvre « ${artwork.title} » créée.` : `Œuvre « ${artwork.title} » enregistrée.`,
      };
    }
    case ADMIN_ARTWORK_SAVE_FAILURE: {
      const { message, artwork } = action.payload;
      return {
        ...state, saving: false, saveError: message,
        items: artwork ? upsert(state.items, artwork) : state.items,
        lastSavedId: artwork?.id ?? null,
      };
    }

    case ADMIN_ARTWORK_PUBLISH_REQUEST: return { ...state, publishingId: action.payload.artwork.id, error: null, success: null };
    case ADMIN_ARTWORK_REPLACED: return { ...state, items: upsert(state.items, action.payload) };
    case ADMIN_ARTWORK_UPDATED: {
      const a = action.payload;
      return {
        ...state, publishingId: null, items: upsert(state.items, a),
        success: a.isPublished ? `« ${a.title} » est en ligne.` : `« ${a.title} » est repassée en brouillon.`,
      };
    }
    case ADMIN_ARTWORK_FAILURE: return { ...state, publishingId: null, error: action.payload };

    case ADMIN_ARTWORK_DELETE_REQUEST: return { ...state, deletingId: action.payload, error: null, success: null };
    case ADMIN_ARTWORK_DELETE_SUCCESS: {
      const removed = state.items.find((a) => a.id === action.payload);
      return {
        ...state, deletingId: null,
        items: state.items.filter((a) => a.id !== action.payload),
        success: `Œuvre « ${removed?.title ?? ''} » supprimée.`,
      };
    }
    case ADMIN_ARTWORK_DELETE_FAILURE: return { ...state, deletingId: null, error: action.payload };

    case ADMIN_ARTWORKS_REORDER_REQUEST: {
      const { ids } = action.payload;
      return {
        ...state, error: null,
        items: state.items.map((a) => (ids.includes(a.id) ? { ...a, sortOrder: ids.indexOf(a.id) + 1 } : a)),
      };
    }
    case ADMIN_ARTWORKS_REORDER_FAILURE: return { ...state, items: action.payload.previous, error: action.payload.message };

    case ADMIN_ARTWORK_RESET: return { ...state, saveError: null, success: null, error: null, lastSavedId: null };
    default: return state;
  }
}

// Œuvres d'une collection dans l'ordre d'accrochage.
export const sortArtworks = (items) => [...items].sort((a, b) =>
  (a.collectionId - b.collectionId) || ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) || (a.title ?? '').localeCompare(b.title ?? '', 'fr'));
