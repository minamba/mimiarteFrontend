export const ARTWORKS_FETCH_REQUEST = 'ARTWORKS_FETCH_REQUEST';
export const ARTWORKS_FETCH_SUCCESS = 'ARTWORKS_FETCH_SUCCESS';
export const ARTWORKS_FETCH_FAILURE = 'ARTWORKS_FETCH_FAILURE';
export const ARTWORKS_INVALIDATE = 'ARTWORKS_INVALIDATE';   // modifiées dans l'admin : à recharger

// Charge toutes les œuvres publiées (catalogue encore modeste : un seul appel suffit).
// force : relire même si déjà chargées (changement de langue : les textes traduits viennent de l'Api).
export const fetchArtworks = (force = false) => ({ type: ARTWORKS_FETCH_REQUEST, force });
