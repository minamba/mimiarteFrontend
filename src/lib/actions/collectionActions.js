export const COLLECTIONS_FETCH_REQUEST = 'COLLECTIONS_FETCH_REQUEST';
export const COLLECTIONS_FETCH_SUCCESS = 'COLLECTIONS_FETCH_SUCCESS';
export const COLLECTIONS_FETCH_FAILURE = 'COLLECTIONS_FETCH_FAILURE';

export const COLLECTION_SAVE_REQUEST = 'COLLECTION_SAVE_REQUEST';
export const COLLECTION_SAVE_SUCCESS = 'COLLECTION_SAVE_SUCCESS';
export const COLLECTION_SAVE_FAILURE = 'COLLECTION_SAVE_FAILURE';

export const COLLECTION_DELETE_REQUEST = 'COLLECTION_DELETE_REQUEST';
export const COLLECTION_DELETE_SUCCESS = 'COLLECTION_DELETE_SUCCESS';
export const COLLECTION_DELETE_FAILURE = 'COLLECTION_DELETE_FAILURE';

export const COLLECTIONS_REORDER_REQUEST = 'COLLECTIONS_REORDER_REQUEST';
export const COLLECTIONS_REORDER_FAILURE = 'COLLECTIONS_REORDER_FAILURE';

export const COLLECTION_RESET = 'COLLECTION_RESET';

export const fetchCollections = () => ({ type: COLLECTIONS_FETCH_REQUEST });
// Création si data.id est vide, modification sinon.
export const saveCollection = (data) => ({ type: COLLECTION_SAVE_REQUEST, payload: data });
export const deleteCollection = (id) => ({ type: COLLECTION_DELETE_REQUEST, payload: id });
// ids : nouvel ordre complet, appliqué tout de suite à l'écran ; previous : liste à rétablir si l'API refuse.
export const reorderCollections = (ids, previous) => ({ type: COLLECTIONS_REORDER_REQUEST, payload: { ids, previous } });
export const resetCollection = () => ({ type: COLLECTION_RESET });
