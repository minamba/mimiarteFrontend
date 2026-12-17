import { call, put, takeEvery, takeLatest } from 'redux-saga/effects';
import * as api from '../api/artworkApi';
import { getErrorMessage } from '../api/errors';
import {
  ADMIN_ARTWORKS_FETCH_REQUEST, ADMIN_ARTWORKS_FETCH_SUCCESS, ADMIN_ARTWORKS_FETCH_FAILURE,
  ADMIN_ARTWORK_SAVE_REQUEST, ADMIN_ARTWORK_SAVE_SUCCESS, ADMIN_ARTWORK_SAVE_FAILURE,
  ADMIN_ARTWORK_PUBLISH_REQUEST, ADMIN_ARTWORK_UPDATED, ADMIN_ARTWORK_FAILURE,
  ADMIN_ARTWORK_DELETE_REQUEST, ADMIN_ARTWORK_DELETE_SUCCESS, ADMIN_ARTWORK_DELETE_FAILURE,
  ADMIN_ARTWORKS_REORDER_REQUEST, ADMIN_ARTWORKS_REORDER_FAILURE,
} from '../actions/adminArtworkActions';
import { ARTWORKS_INVALIDATE } from '../actions/artworkActions';
import { fetchCollections } from '../actions/collectionActions';
import { invalidateOffers } from '../hooks/useArtworkOffer';

// Le site (œuvres publiées, nombre d'œuvres par collection) doit refléter les changements.
function* refreshSite() {
  invalidateOffers();   // prix, formats et options recalculés au prochain affichage
  yield put({ type: ARTWORKS_INVALIDATE });
  yield put(fetchCollections());
}

function* fetchSaga() {
  try {
    const { data } = yield call(api.getAllArtworks);
    yield put({ type: ADMIN_ARTWORKS_FETCH_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: ADMIN_ARTWORKS_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

// Enregistrement en 3 temps, pour ne jamais mettre en ligne une œuvre sans image :
//   1. les informations (en brouillon tant que l'image n'est pas enregistrée),
//   2. l'image, s'il y en a une nouvelle,
//   3. la mise en ligne, si elle est demandée.
function* saveSaga(action) {
  const { data, image, hadImage } = action.payload;
  const created = !data.id;
  const publishNow = data.isPublished && hadImage;
  let artwork = null;
  try {
    ({ data: artwork } = yield call(created ? api.addArtwork : api.updateArtwork, { ...data, isPublished: publishNow }));
    if (image) ({ data: artwork } = yield call(api.uploadArtworkImage, artwork.id, image, data.imageAlt));
    else if (!created && (data.imageAlt ?? '') !== (artwork.imageAlt ?? '') && artwork.imagePath) {
      ({ data: artwork } = yield call(api.saveArtworkImageSettings, artwork.id, data.imageAlt, artwork.imageFraming));
    }
    if (data.isPublished && !publishNow) ({ data: artwork } = yield call(api.updateArtwork, { ...data, id: artwork.id, isPublished: true }));
    yield put({ type: ADMIN_ARTWORK_SAVE_SUCCESS, payload: { artwork, created } });
  } catch (error) {
    const message = getErrorMessage(error);
    yield put({
      type: ADMIN_ARTWORK_SAVE_FAILURE,
      payload: { artwork, message: artwork && created ? `L’œuvre a été créée en brouillon, mais : ${message}` : message },
    });
  }
  yield* refreshSite();
}

function* publishSaga(action) {
  const { artwork, isPublished } = action.payload;
  // Le coup de cœur est toujours renvoyé : sinon publier / dépublier l'effacerait.
  const isFeatured = action.payload.isFeatured ?? Boolean(artwork.isFeatured);
  try {
    const { data } = yield call(api.updateArtwork, {
      id: artwork.id, collectionId: artwork.collectionId, title: artwork.title, description: artwork.description,
      technique: artwork.technique, price: artwork.price, sortOrder: artwork.sortOrder, isPublished, isFeatured,
    });
    yield put({ type: ADMIN_ARTWORK_UPDATED, payload: data });
    yield* refreshSite();
  } catch (error) {
    yield put({ type: ADMIN_ARTWORK_FAILURE, payload: getErrorMessage(error) });
  }
}

function* deleteSaga(action) {
  try {
    yield call(api.deleteArtwork, action.payload);
    yield put({ type: ADMIN_ARTWORK_DELETE_SUCCESS, payload: action.payload });
    yield* refreshSite();
  } catch (error) {
    yield put({ type: ADMIN_ARTWORK_DELETE_FAILURE, payload: getErrorMessage(error) });
  }
}

function* reorderSaga(action) {
  const { collectionId, ids, previous } = action.payload;
  try {
    yield call(api.reorderArtworks, collectionId, ids);
    yield put({ type: ARTWORKS_INVALIDATE });
  } catch (error) {
    yield put({ type: ADMIN_ARTWORKS_REORDER_FAILURE, payload: { previous, message: getErrorMessage(error) } });
  }
}

export default function* adminArtworkSaga() {
  yield takeLatest(ADMIN_ARTWORKS_FETCH_REQUEST, fetchSaga);
  yield takeLatest(ADMIN_ARTWORK_SAVE_REQUEST, saveSaga);
  yield takeEvery(ADMIN_ARTWORK_PUBLISH_REQUEST, publishSaga);
  yield takeEvery(ADMIN_ARTWORK_DELETE_REQUEST, deleteSaga);
  yield takeLatest(ADMIN_ARTWORKS_REORDER_REQUEST, reorderSaga);
}
