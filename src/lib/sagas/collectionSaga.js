import { call, put, takeEvery, takeLatest } from 'redux-saga/effects';
import * as api from '../api/collectionApi';
import { getErrorMessage } from '../api/errors';
import {
  COLLECTIONS_FETCH_REQUEST, COLLECTIONS_FETCH_SUCCESS, COLLECTIONS_FETCH_FAILURE,
  COLLECTION_SAVE_REQUEST, COLLECTION_SAVE_SUCCESS, COLLECTION_SAVE_FAILURE,
  COLLECTION_DELETE_REQUEST, COLLECTION_DELETE_SUCCESS, COLLECTION_DELETE_FAILURE,
  COLLECTIONS_REORDER_REQUEST, COLLECTIONS_REORDER_FAILURE,
} from '../actions/collectionActions';

function* fetchCollectionsSaga() {
  try {
    const { data } = yield call(api.getCollections);
    yield put({ type: COLLECTIONS_FETCH_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: COLLECTIONS_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

function* saveCollectionSaga(action) {
  const created = !action.payload.id;
  try {
    const { data } = yield call(created ? api.addCollection : api.updateCollection, action.payload);
    yield put({ type: COLLECTION_SAVE_SUCCESS, payload: { collection: data, created } });
  } catch (error) {
    yield put({ type: COLLECTION_SAVE_FAILURE, payload: getErrorMessage(error) });
  }
}

function* deleteCollectionSaga(action) {
  try {
    yield call(api.deleteCollection, action.payload);
    yield put({ type: COLLECTION_DELETE_SUCCESS, payload: action.payload });
  } catch (error) {
    yield put({ type: COLLECTION_DELETE_FAILURE, payload: getErrorMessage(error) });
  }
}

// L'ordre change tout de suite à l'écran ; on revient à l'ancien si l'API refuse.
function* reorderSaga(action) {
  const { ids, previous } = action.payload;
  try {
    yield call(api.reorderCollections, ids);
  } catch (error) {
    yield put({ type: COLLECTIONS_REORDER_FAILURE, payload: { previous, message: getErrorMessage(error) } });
  }
}

export default function* collectionSaga() {
  yield takeLatest(COLLECTIONS_FETCH_REQUEST, fetchCollectionsSaga);
  yield takeLatest(COLLECTION_SAVE_REQUEST, saveCollectionSaga);
  yield takeEvery(COLLECTION_DELETE_REQUEST, deleteCollectionSaga);
  yield takeLatest(COLLECTIONS_REORDER_REQUEST, reorderSaga);
}
