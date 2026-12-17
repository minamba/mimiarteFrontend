import { ARTWORKS_FETCH_REQUEST, ARTWORKS_FETCH_SUCCESS, ARTWORKS_FETCH_FAILURE, ARTWORKS_INVALIDATE } from '../actions/artworkActions';

const initialState = { items: [], loaded: false, loading: false, error: null };

export default function artworkReducer(state = initialState, action) {
  switch (action.type) {
    case ARTWORKS_FETCH_REQUEST: return { ...state, loading: true, error: null };
    case ARTWORKS_FETCH_SUCCESS: return { ...state, loading: false, loaded: true, items: action.payload };
    case ARTWORKS_FETCH_FAILURE: return { ...state, loading: false, loaded: true, error: action.payload };
    case ARTWORKS_INVALIDATE: return { ...state, loaded: false };
    default: return state;
  }
}

// Œuvres publiées d'une collection, dans l'ordre d'accrochage.
export const artworksOf = (items, collectionId) => items
  .filter((a) => a.collectionId === collectionId)
  .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
