import {
  ACCOUNT_FETCH_REQUEST, ACCOUNT_FETCH_SUCCESS, ACCOUNT_FETCH_FAILURE,
  ACCOUNT_SAVE_REQUEST, ACCOUNT_SAVE_SUCCESS, ACCOUNT_SAVE_FAILURE,
  ACCOUNT_PREFS_REQUEST, ACCOUNT_PREFS_SUCCESS, ACCOUNT_PREFS_FAILURE,
  ACCOUNT_RESET_STATUS,
} from '../actions/accountActions';
import { AUTH_USER_LOADED, LOGOUT } from '../actions/authActions';

// Fiche du client connecté (espace client).
export const initialState = {
  profile: null,        // { email, emailConfirmed, firstName, lastName, phone, offersEmail, offersEmailUpdatedAt, createdAt } (adresses : api/account/addresses)
  userId: null,         // compte auquel appartient la fiche chargée
  loaded: false,
  loading: false,
  error: null,
  saving: false,
  saveError: null,
  saved: false,
  prefsSaving: false,
  prefsError: null,
  prefsSaved: false,
};

export default function accountReducer(state = initialState, action) {
  switch (action.type) {
    case ACCOUNT_FETCH_REQUEST:
      return { ...state, loading: true, error: null };
    case ACCOUNT_FETCH_SUCCESS:
      return { ...state, loading: false, loaded: true, profile: action.payload, userId: action.meta?.userId ?? state.userId };
    case ACCOUNT_FETCH_FAILURE:
      return { ...state, loading: false, error: action.payload };

    case ACCOUNT_SAVE_REQUEST:
      return { ...state, saving: true, saveError: null, saved: false };
    case ACCOUNT_SAVE_SUCCESS:
      return { ...state, saving: false, saved: true, profile: action.payload };
    case ACCOUNT_SAVE_FAILURE:
      return { ...state, saving: false, saveError: action.payload };

    // Affichage immédiat du nouveau choix ; remis comme avant si l'enregistrement échoue.
    case ACCOUNT_PREFS_REQUEST:
      return {
        ...state,
        prefsSaving: true,
        prefsError: null,
        prefsSaved: false,
        profile: state.profile && { ...state.profile, offersEmail: action.payload.offersEmail },
      };
    case ACCOUNT_PREFS_SUCCESS:
      return { ...state, prefsSaving: false, prefsSaved: true, profile: action.payload };
    case ACCOUNT_PREFS_FAILURE:
      return {
        ...state,
        prefsSaving: false,
        prefsError: action.payload.message,
        profile: state.profile && { ...state.profile, offersEmail: action.payload.previous },
      };

    case ACCOUNT_RESET_STATUS:
      return { ...state, saveError: null, saved: false, prefsError: null, prefsSaved: false };

    // Déconnexion, ou session relue sans utilisateur : la fiche ne doit pas rester en mémoire.
    case LOGOUT:
      return initialState;
    case AUTH_USER_LOADED:
      return action.payload ? state : initialState;
    default:
      return state;
  }
}

// Nom affiché : prénom de la fiche, sinon celui du jeton, sinon rien.
export const displayFirstName = (account, auth) => account.profile?.firstName || auth.user?.firstName || null;
