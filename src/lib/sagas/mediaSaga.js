import { call, put, takeEvery, takeLatest } from 'redux-saga/effects';
import * as homeApi from '../api/homeApi';
import * as collectionApi from '../api/collectionApi';
import { getErrorMessage } from '../api/errors';
import {
  HOME_IMAGES_FETCH_REQUEST, HOME_IMAGES_FETCH_SUCCESS, HOME_IMAGES_FETCH_FAILURE,
  MEDIA_SAVE_REQUEST, MEDIA_RESET_REQUEST, MEDIA_SETTINGS_REQUEST, MEDIA_SUCCESS, MEDIA_FAILURE,
  HOME_IMAGE_UPDATED, COLLECTION_UPDATED, slotId,
} from '../actions/mediaActions';

function* fetchHomeImagesSaga() {
  try {
    const { data } = yield call(homeApi.getHomeImages);
    yield put({ type: HOME_IMAGES_FETCH_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: HOME_IMAGES_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

function* applyResult(slot, data) {
  if (slot.type === 'home') yield put({ type: HOME_IMAGE_UPDATED, payload: data });
  else yield put({ type: COLLECTION_UPDATED, payload: data });
}

function* saveSaga(action) {
  const { slot, blob, alt, framing } = action.payload;
  const id = slotId(slot);
  try {
    const { data } = slot.type === 'home'
      ? yield call(homeApi.uploadHomeImage, slot.key, blob, alt, framing)
      : yield call(collectionApi.uploadCollectionCover, slot.id, blob, alt, framing);
    yield* applyResult(slot, data);
    yield put({ type: MEDIA_SUCCESS, payload: { id, message: 'Image enregistrée : elle est en ligne sur l’accueil.' } });
  } catch (error) {
    yield put({ type: MEDIA_FAILURE, payload: { id, message: getErrorMessage(error) } });
  }
}

function* settingsSaga(action) {
  const { slot, alt, framing } = action.payload;
  const id = slotId(slot);
  try {
    const { data } = slot.type === 'home'
      ? yield call(homeApi.saveHomeImageSettings, slot.key, alt, framing)
      : yield call(collectionApi.saveCollectionCoverSettings, slot.id, alt, framing);
    yield* applyResult(slot, data);
    yield put({ type: MEDIA_SUCCESS, payload: { id, message: 'Cadrage enregistré : il est en ligne sur l’accueil.' } });
  } catch (error) {
    yield put({ type: MEDIA_FAILURE, payload: { id, message: getErrorMessage(error) } });
  }
}

function* resetSaga(action) {
  const { slot } = action.payload;
  const id = slotId(slot);
  try {
    const { data } = slot.type === 'home'
      ? yield call(homeApi.resetHomeImage, slot.key)
      : yield call(collectionApi.removeCollectionCover, slot.id);
    yield* applyResult(slot, data);
    yield put({ type: MEDIA_SUCCESS, payload: { id, message: 'Image par défaut rétablie.' } });
  } catch (error) {
    yield put({ type: MEDIA_FAILURE, payload: { id, message: getErrorMessage(error) } });
  }
}

export default function* mediaSaga() {
  yield takeLatest(HOME_IMAGES_FETCH_REQUEST, fetchHomeImagesSaga);
  yield takeEvery(MEDIA_SAVE_REQUEST, saveSaga);
  yield takeEvery(MEDIA_SETTINGS_REQUEST, settingsSaga);
  yield takeEvery(MEDIA_RESET_REQUEST, resetSaga);
}
