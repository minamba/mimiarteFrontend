import {
  AUTH_USER_LOADED, AUTH_LOGIN_REDIRECT, AUTH_CALLBACK, AUTH_FAILURE, LOGOUT, SIGNOUT,
} from '../actions/authActions';

export const initialState = {
  initialized: false,      // la session existante a-t-elle été relue ?
  accessToken: null,
  expiresAt: null,
  user: null,              // { id, email, firstName, emailVerified, roles: [] }
  loading: false,
  error: null,
  notice: null,            // ex. « Votre session a expiré »
  returnTo: null,          // page à rouvrir après la connexion
  signingOut: false,       // redirection de déconnexion en cours
};

export default function authReducer(state = initialState, action) {
  switch (action.type) {
    case AUTH_USER_LOADED:
      return {
        ...state,
        initialized: true,
        loading: false,
        accessToken: action.payload?.accessToken ?? null,
        expiresAt: action.payload?.expiresAt ?? null,
        user: action.payload?.user ?? null,
        returnTo: action.meta?.returnTo ?? state.returnTo,
      };
    case AUTH_LOGIN_REDIRECT:
    case AUTH_CALLBACK:
      return { ...state, loading: true, error: null, notice: null };
    case AUTH_FAILURE:
      return { ...state, initialized: true, loading: false, error: action.payload };
    case LOGOUT:
      return { ...initialState, initialized: true, notice: action.payload };
    // L'état n'est pas vidé : la page quitte le site vers le serveur d'identité.
    // (Le vider ici déclencherait une nouvelle connexion automatique qui annulerait la déconnexion.)
    case SIGNOUT:
      return { ...state, signingOut: true };
    default:
      return state;
  }
}

export const isAuthenticated = (auth) =>
  Boolean(auth.accessToken) && new Date(auth.expiresAt) > new Date();

export const isAdmin = (auth) =>
  Boolean(auth.accessToken) && new Date(auth.expiresAt) > new Date() && Boolean(auth.user?.roles?.includes('Admin'));
