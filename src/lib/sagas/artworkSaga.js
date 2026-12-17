import { call, put, select, takeLatest } from 'redux-saga/effects';
import { getArtworks } from '../api/artworkApi';
import { getErrorMessage } from '../api/errors';
import { ARTWORKS_FETCH_REQUEST, ARTWORKS_FETCH_SUCCESS, ARTWORKS_FETCH_FAILURE } from '../actions/artworkActions';

function* fetchArtworksSaga({ force }) {
  if (!force && (yield select((s) => s.artwork.loaded && !s.artwork.error && s.artwork.items.length))) {
    yield put({ type: ARTWORKS_FETCH_SUCCESS, payload: yield select((s) => s.artwork.items) });
    return;   // déjà chargées : pas de nouvel appel à chaque page
  }
  try {
    const { data } = yield call(getArtworks);
    yield put({ type: ARTWORKS_FETCH_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: ARTWORKS_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

export default function* artworkSaga() {
  yield takeLatest(ARTWORKS_FETCH_REQUEST, fetchArtworksSaga);
}
