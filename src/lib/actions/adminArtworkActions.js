// Œuvres côté administration : brouillons compris.
export const ADMIN_ARTWORKS_FETCH_REQUEST = 'ADMIN_ARTWORKS_FETCH_REQUEST';
export const ADMIN_ARTWORKS_FETCH_SUCCESS = 'ADMIN_ARTWORKS_FETCH_SUCCESS';
export const ADMIN_ARTWORKS_FETCH_FAILURE = 'ADMIN_ARTWORKS_FETCH_FAILURE';

export const ADMIN_ARTWORK_SAVE_REQUEST = 'ADMIN_ARTWORK_SAVE_REQUEST';
export const ADMIN_ARTWORK_SAVE_SUCCESS = 'ADMIN_ARTWORK_SAVE_SUCCESS';
export const ADMIN_ARTWORK_SAVE_FAILURE = 'ADMIN_ARTWORK_SAVE_FAILURE';

export const ADMIN_ARTWORK_PUBLISH_REQUEST = 'ADMIN_ARTWORK_PUBLISH_REQUEST';
export const ADMIN_ARTWORK_UPDATED = 'ADMIN_ARTWORK_UPDATED';
export const ADMIN_ARTWORK_REPLACED = 'ADMIN_ARTWORK_REPLACED';   // œuvre modifiée hors formulaire (ex. fichier HD), sans message

export const ADMIN_ARTWORK_DELETE_REQUEST = 'ADMIN_ARTWORK_DELETE_REQUEST';
export const ADMIN_ARTWORK_DELETE_SUCCESS = 'ADMIN_ARTWORK_DELETE_SUCCESS';
export const ADMIN_ARTWORK_DELETE_FAILURE = 'ADMIN_ARTWORK_DELETE_FAILURE';

export const ADMIN_ARTWORKS_REORDER_REQUEST = 'ADMIN_ARTWORKS_REORDER_REQUEST';
export const ADMIN_ARTWORKS_REORDER_FAILURE = 'ADMIN_ARTWORKS_REORDER_FAILURE';

export const ADMIN_ARTWORK_FAILURE = 'ADMIN_ARTWORK_FAILURE';   // erreur d'une action rapide (publication)
export const ADMIN_ARTWORK_RESET = 'ADMIN_ARTWORK_RESET';

export const fetchAdminArtworks = () => ({ type: ADMIN_ARTWORKS_FETCH_REQUEST });
// data : champs de l'œuvre (id vide = création) ; image : { blob, width, height } préparée, ou null.
// hadImage : l'œuvre a déjà une image enregistrée (modification).
export const saveArtwork = (data, image, hadImage) => ({ type: ADMIN_ARTWORK_SAVE_REQUEST, payload: { data, image, hadImage } });
export const publishArtwork = (artwork, isPublished) => ({ type: ADMIN_ARTWORK_PUBLISH_REQUEST, payload: { artwork, isPublished } });
// « Coup de cœur » depuis la liste : même enregistrement rapide que Publier / Dépublier.
export const featureArtwork = (artwork, isFeatured) => ({ type: ADMIN_ARTWORK_PUBLISH_REQUEST, payload: { artwork, isPublished: artwork.isPublished, isFeatured } });
export const deleteArtwork = (id) => ({ type: ADMIN_ARTWORK_DELETE_REQUEST, payload: id });
// ids : nouvel ordre des œuvres de la collection ; previous : liste à rétablir si l'API refuse.
export const reorderArtworks = (collectionId, ids, previous) => ({ type: ADMIN_ARTWORKS_REORDER_REQUEST, payload: { collectionId, ids, previous } });
export const resetAdminArtwork = () => ({ type: ADMIN_ARTWORK_RESET });

export const replaceArtwork = (artwork) => ({ type: ADMIN_ARTWORK_REPLACED, payload: artwork });
