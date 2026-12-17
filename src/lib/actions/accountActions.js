export const ACCOUNT_FETCH_REQUEST = 'ACCOUNT_FETCH_REQUEST';
export const ACCOUNT_FETCH_SUCCESS = 'ACCOUNT_FETCH_SUCCESS';
export const ACCOUNT_FETCH_FAILURE = 'ACCOUNT_FETCH_FAILURE';

export const ACCOUNT_SAVE_REQUEST = 'ACCOUNT_SAVE_REQUEST';
export const ACCOUNT_SAVE_SUCCESS = 'ACCOUNT_SAVE_SUCCESS';
export const ACCOUNT_SAVE_FAILURE = 'ACCOUNT_SAVE_FAILURE';

export const ACCOUNT_PREFS_REQUEST = 'ACCOUNT_PREFS_REQUEST';
export const ACCOUNT_PREFS_SUCCESS = 'ACCOUNT_PREFS_SUCCESS';
export const ACCOUNT_PREFS_FAILURE = 'ACCOUNT_PREFS_FAILURE';

export const ACCOUNT_RESET_STATUS = 'ACCOUNT_RESET_STATUS';   // efface les messages « enregistré » / erreurs

export const fetchAccount = () => ({ type: ACCOUNT_FETCH_REQUEST });
export const saveAccount = (data) => ({ type: ACCOUNT_SAVE_REQUEST, payload: data });
export const savePreferences = (offersEmail) => ({ type: ACCOUNT_PREFS_REQUEST, payload: { offersEmail } });
export const resetAccountStatus = () => ({ type: ACCOUNT_RESET_STATUS });
