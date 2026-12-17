export const HOME_IMAGES_FETCH_REQUEST = 'HOME_IMAGES_FETCH_REQUEST';
export const HOME_IMAGES_FETCH_SUCCESS = 'HOME_IMAGES_FETCH_SUCCESS';
export const HOME_IMAGES_FETCH_FAILURE = 'HOME_IMAGES_FETCH_FAILURE';

// Enregistrement / remise par défaut d'une image (accueil ou couverture de collection).
// slot : { type: 'home', key: 'hero' } ou { type: 'collection', id: 3 }
export const MEDIA_SAVE_REQUEST = 'MEDIA_SAVE_REQUEST';
export const MEDIA_RESET_REQUEST = 'MEDIA_RESET_REQUEST';
export const MEDIA_SETTINGS_REQUEST = 'MEDIA_SETTINGS_REQUEST';   // cadrage + description seuls

// Aperçu en direct (page d'accueil chargée dans l'éditeur) : images et cadrages non enregistrés.
export const PREVIEW_SET = 'PREVIEW_SET';
export const MEDIA_SUCCESS = 'MEDIA_SUCCESS';
export const MEDIA_FAILURE = 'MEDIA_FAILURE';
export const MEDIA_CLEAR_STATUS = 'MEDIA_CLEAR_STATUS';

export const HOME_IMAGE_UPDATED = 'HOME_IMAGE_UPDATED';
export const COLLECTION_UPDATED = 'COLLECTION_UPDATED';

export const slotId = (slot) => (slot.type === 'home' ? `home:${slot.key}` : `collection:${slot.id}`);

export const fetchHomeImages = () => ({ type: HOME_IMAGES_FETCH_REQUEST });
export const saveMedia = (slot, blob, alt, framing) => ({ type: MEDIA_SAVE_REQUEST, payload: { slot, blob, alt, framing } });
export const saveMediaSettings = (slot, alt, framing) => ({ type: MEDIA_SETTINGS_REQUEST, payload: { slot, alt, framing } });
export const setPreview = (overrides) => ({ type: PREVIEW_SET, payload: overrides });
export const resetMedia = (slot) => ({ type: MEDIA_RESET_REQUEST, payload: { slot } });
export const clearMediaStatus = (id) => ({ type: MEDIA_CLEAR_STATUS, payload: id });
