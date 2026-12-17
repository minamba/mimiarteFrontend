import {
  THEMES_FETCH_REQUEST, THEMES_FETCH_SUCCESS, THEMES_FETCH_FAILURE,
  THEME_RULES_FETCH_SUCCESS,
  THEME_SAVE_REQUEST, THEME_SAVE_SUCCESS, THEME_SAVE_FAILURE,
  THEME_DELETE_REQUEST, THEME_DELETE_SUCCESS, THEME_DELETE_FAILURE,
  THEME_RESET,
} from '../actions/themeActions';

export const initialState = {
  items: [],
  loaded: false,
  loading: false,
  error: null,         // erreur de chargement de la liste
  rules: [],           // règles de génération imposées à toutes les séries
  saving: false,
  saveError: null,
  success: null,       // message de confirmation (création, modification, suppression)
  deletingId: null,
};

export default function themeReducer(state = initialState, action) {
  switch (action.type) {
    case THEMES_FETCH_REQUEST:
      return { ...state, loading: true, error: null };
    case THEMES_FETCH_SUCCESS:
      return { ...state, loading: false, loaded: true, items: action.payload };
    case THEMES_FETCH_FAILURE:
      return { ...state, loading: false, error: action.payload };

    case THEME_RULES_FETCH_SUCCESS:
      return { ...state, rules: action.payload };

    case THEME_SAVE_REQUEST:
      return { ...state, saving: true, saveError: null, success: null };
    case THEME_SAVE_SUCCESS: {
      const { theme, created } = action.payload;
      const others = state.items.filter((t) => t.id !== theme.id);
      return {
        ...state,
        saving: false,
        items: [theme, ...others],
        success: created ? `Thème « ${theme.name} » créé.` : `Thème « ${theme.name} » modifié.`,
      };
    }
    case THEME_SAVE_FAILURE:
      return { ...state, saving: false, saveError: action.payload };

    case THEME_DELETE_REQUEST:
      return { ...state, deletingId: action.payload, error: null, success: null };
    case THEME_DELETE_SUCCESS: {
      const removed = state.items.find((t) => t.id === action.payload);
      return {
        ...state,
        deletingId: null,
        items: state.items.filter((t) => t.id !== action.payload),
        success: `Thème « ${removed?.name ?? ''} » supprimé.`,
      };
    }
    case THEME_DELETE_FAILURE:
      return { ...state, deletingId: null, error: action.payload };

    case THEME_RESET:
      return { ...state, saveError: null, success: null };
    default:
      return state;
  }
}
