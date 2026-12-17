export const THEMES_FETCH_REQUEST = 'THEMES_FETCH_REQUEST';
export const THEMES_FETCH_SUCCESS = 'THEMES_FETCH_SUCCESS';
export const THEMES_FETCH_FAILURE = 'THEMES_FETCH_FAILURE';

export const THEME_RULES_FETCH_REQUEST = 'THEME_RULES_FETCH_REQUEST';
export const THEME_RULES_FETCH_SUCCESS = 'THEME_RULES_FETCH_SUCCESS';

export const THEME_SAVE_REQUEST = 'THEME_SAVE_REQUEST';
export const THEME_SAVE_SUCCESS = 'THEME_SAVE_SUCCESS';
export const THEME_SAVE_FAILURE = 'THEME_SAVE_FAILURE';

export const THEME_DELETE_REQUEST = 'THEME_DELETE_REQUEST';
export const THEME_DELETE_SUCCESS = 'THEME_DELETE_SUCCESS';
export const THEME_DELETE_FAILURE = 'THEME_DELETE_FAILURE';

export const THEME_RESET = 'THEME_RESET';

export const fetchThemes = () => ({ type: THEMES_FETCH_REQUEST });
export const fetchThemeRules = () => ({ type: THEME_RULES_FETCH_REQUEST });
// Création si data.id est vide, modification sinon.
export const saveTheme = (data) => ({ type: THEME_SAVE_REQUEST, payload: data });
export const deleteTheme = (id) => ({ type: THEME_DELETE_REQUEST, payload: id });
export const resetTheme = () => ({ type: THEME_RESET });
