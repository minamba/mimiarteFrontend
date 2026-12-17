import { call, put, takeLatest, takeEvery } from 'redux-saga/effects';
import * as api from '../api/themeApi';
import { getErrorMessage } from '../api/errors';
import {
  THEMES_FETCH_REQUEST, THEMES_FETCH_SUCCESS, THEMES_FETCH_FAILURE,
  THEME_RULES_FETCH_REQUEST, THEME_RULES_FETCH_SUCCESS,
  THEME_SAVE_REQUEST, THEME_SAVE_SUCCESS, THEME_SAVE_FAILURE,
  THEME_DELETE_REQUEST, THEME_DELETE_SUCCESS, THEME_DELETE_FAILURE,
} from '../actions/themeActions';

function* fetchThemesSaga() {
  try {
    const { data } = yield call(api.getThemes);
    yield put({ type: THEMES_FETCH_SUCCESS, payload: data });
  } catch (error) {
    yield put({ type: THEMES_FETCH_FAILURE, payload: getErrorMessage(error) });
  }
}

function* fetchRulesSaga() {
  try {
    const { data } = yield call(api.getThemeRules);
    yield put({ type: THEME_RULES_FETCH_SUCCESS, payload: data });
  } catch {
    // Non bloquant : le formulaire reste utilisable sans l'encart des règles.
  }
}

function* saveThemeSaga(action) {
  const created = !action.payload.id;
  try {
    const { data } = yield call(created ? api.addTheme : api.updateTheme, action.payload);
    yield put({ type: THEME_SAVE_SUCCESS, payload: { theme: data, created } });
  } catch (error) {
    yield put({ type: THEME_SAVE_FAILURE, payload: getErrorMessage(error) });
  }
}

function* deleteThemeSaga(action) {
  try {
    yield call(api.deleteTheme, action.payload);
    yield put({ type: THEME_DELETE_SUCCESS, payload: action.payload });
  } catch (error) {
    yield put({ type: THEME_DELETE_FAILURE, payload: getErrorMessage(error) });
  }
}

export default function* themeSaga() {
  yield takeLatest(THEMES_FETCH_REQUEST, fetchThemesSaga);
  yield takeLatest(THEME_RULES_FETCH_REQUEST, fetchRulesSaga);
  yield takeLatest(THEME_SAVE_REQUEST, saveThemeSaga);
  yield takeEvery(THEME_DELETE_REQUEST, deleteThemeSaga);
}
