import { getLang } from '../i18n/I18nProvider';
import { call, put, take, takeLatest, fork } from 'redux-saga/effects';
import { eventChannel } from 'redux-saga';
import { userManager, toAuthState } from '../auth/oidc';
import {
  AUTH_INIT, AUTH_USER_LOADED, AUTH_LOGIN_REDIRECT, AUTH_CALLBACK, AUTH_FAILURE, LOGOUT, SIGNOUT, AUTH_REFRESH,
} from '../actions/authActions';
import { fetchAccount } from '../actions/accountActions';

const describe = (error) =>
  error?.message?.includes('Failed to fetch') || error?.message?.includes('Network')
    ? 'Impossible de joindre le serveur de connexion.'
    : error?.error_description || error?.message || 'La connexion a échoué, veuillez réessayer.';

// Démarrage : relit la session ; si le jeton a expiré mais qu'un refresh token existe, le renouvelle.
function* initSaga() {
  try {
    let user = yield call([userManager, userManager.getUser]);
    if (user?.expired && user.refresh_token) {
      try {
        user = yield call([userManager, userManager.signinSilent]);
      } catch {
        user = null;
        yield call([userManager, userManager.removeUser]);
      }
    }
    yield put({ type: AUTH_USER_LOADED, payload: toAuthState(user) });
  } catch {
    yield put({ type: AUTH_USER_LOADED, payload: null });
  }
}

function* loginRedirectSaga(action) {
  try {
    // Langue du site transmise aux pages de connexion et d'inscription (paramètre OpenID Connect standard ui_locales).
    const extraQueryParams = { ui_locales: getLang(), ...(action.meta?.signup ? { mimiarte_screen: 'signup' } : {}) };
    yield call([userManager, userManager.signinRedirect], { state: { from: action.payload }, extraQueryParams });
  } catch (error) {
    yield put({ type: AUTH_FAILURE, payload: describe(error) });
  }
}

function* callbackSaga() {
  try {
    const user = yield call([userManager, userManager.signinRedirectCallback]);
    yield put({ type: AUTH_USER_LOADED, payload: toAuthState(user), meta: { returnTo: user.state?.from ?? '/admin' } });
  } catch (error) {
    yield put({ type: AUTH_FAILURE, payload: describe(error) });
  }
}

// Jeton renouvelé à la demande (le serveur d'identité relit le compte : e-mail confirmé, prénom…).
function* refreshSaga() {
  try {
    const user = yield call([userManager, userManager.signinSilent]);
    yield put({ type: AUTH_USER_LOADED, payload: toAuthState(user) });
    yield put(fetchAccount());
  } catch {
    // Pas bloquant : le jeton sera de toute façon renouvelé avant son expiration.
  }
}

// Session expirée : nettoyage local, l'utilisateur reste sur la page de connexion.
function* logoutSaga() {
  yield call([userManager, userManager.removeUser]);
}

// Déconnexion volontaire : ferme la session du serveur d'identité (cookie) puis revient sur le site.
function* signoutSaga() {
  try {
    yield call([userManager, userManager.signoutRedirect]);
  } catch {
    yield call([userManager, userManager.removeUser]);
    yield put({ type: LOGOUT, payload: null });
  }
}

// Événements d'oidc-client-ts : jeton renouvelé, renouvellement échoué.
function userEvents() {
  return eventChannel((emit) => {
    const onLoaded = (user) => emit({ type: AUTH_USER_LOADED, payload: toAuthState(user) });
    const onRenewError = () => emit({ type: LOGOUT, payload: 'Votre session a expiré, reconnectez-vous.' });
    userManager.events.addUserLoaded(onLoaded);
    userManager.events.addSilentRenewError(onRenewError);
    return () => {
      userManager.events.removeUserLoaded(onLoaded);
      userManager.events.removeSilentRenewError(onRenewError);
    };
  });
}

function* watchUserEvents() {
  const channel = yield call(userEvents);
  while (true) {
    const action = yield take(channel);
    yield put(action);
  }
}

export default function* authSaga() {
  yield fork(watchUserEvents);
  yield takeLatest(AUTH_INIT, initSaga);
  yield takeLatest(AUTH_LOGIN_REDIRECT, loginRedirectSaga);
  yield takeLatest(AUTH_CALLBACK, callbackSaga);
  yield takeLatest(LOGOUT, logoutSaga);
  yield takeLatest(SIGNOUT, signoutSaga);
  yield takeLatest(AUTH_REFRESH, refreshSaga);
}
