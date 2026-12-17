import { call, put, select, takeLatest } from 'redux-saga/effects';
import * as api from '../api/accountApi';
import { getErrorMessage } from '../api/errors';
import {
  ACCOUNT_FETCH_REQUEST, ACCOUNT_FETCH_SUCCESS, ACCOUNT_FETCH_FAILURE,
  ACCOUNT_SAVE_REQUEST, ACCOUNT_SAVE_SUCCESS, ACCOUNT_SAVE_FAILURE,
  ACCOUNT_PREFS_REQUEST, ACCOUNT_PREFS_SUCCESS, ACCOUNT_PREFS_FAILURE,
  fetchAccount,
} from '../actions/accountActions';
import { AUTH_USER_LOADED } from '../actions/authActions';

function* fetchAccountSaga() {
  try {
    const userId = yield select((s) => s.auth.user?.id ?? null);
    const { data } = yield call(api.getAccount);
    yield put({ type: ACCOUNT_FETCH_SUCCESS, payload: data, meta: { userId } });
  } catch (error) {
    yield put({ type: ACCOUNT_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

function* saveAccountSaga(action) {
  try {
    const { data } = yield call(api.updateAccount, action.payload);
    yield put({ type: ACCOUNT_SAVE_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: ACCOUNT_SAVE_FAILURE, payload: getErrorMessage(error) });
  }
}

function* savePreferencesSaga(action) {
  const { offersEmail } = action.payload;
  try {
    const { data } = yield call(api.updatePreferences, { offersEmail });
    yield put({ type: ACCOUNT_PREFS_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: ACCOUNT_PREFS_FAILURE, payload: { message: getErrorMessage(error), previous: !offersEmail } });
  }
}

// Un client vient de se connecter (ou un autre compte) : charge sa fiche, ce qui la crée au premier passage.
// Les comptes d'administration n'ont pas de fiche client automatique.
function* onUserLoaded(action) {
  const user = action.payload?.user;
  if (!user || user.roles?.includes('Admin')) return;
  const account = yield select((s) => s.account);
  if (account.userId === user.id && (account.loaded || account.loading)) return;
  yield put(fetchAccount());
}

export default function* accountSaga() {
  yield takeLatest(ACCOUNT_FETCH_REQUEST, fetchAccountSaga);
  yield takeLatest(ACCOUNT_SAVE_REQUEST, saveAccountSaga);
  yield takeLatest(ACCOUNT_PREFS_REQUEST, savePreferencesSaga);
  yield takeLatest(AUTH_USER_LOADED, onUserLoaded);
}
