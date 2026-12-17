export const AUTH_INIT = 'AUTH_INIT';                         // au démarrage : relit la session existante
export const AUTH_USER_LOADED = 'AUTH_USER_LOADED';           // session chargée (ou null)
export const AUTH_LOGIN_REDIRECT = 'AUTH_LOGIN_REDIRECT';     // part vers la page de connexion
export const AUTH_CALLBACK = 'AUTH_CALLBACK';                 // retour du serveur d'identité
export const AUTH_FAILURE = 'AUTH_FAILURE';
export const LOGOUT = 'LOGOUT';                               // fin de session locale (ex. expirée)
export const SIGNOUT = 'SIGNOUT';                             // déconnexion volontaire (serveur d'identité inclus)
export const AUTH_REFRESH = 'AUTH_REFRESH';                   // renouvelle le jeton (ex. adresse e-mail tout juste confirmée)

export const initAuth = () => ({ type: AUTH_INIT });
export const loginRedirect = (from = '/admin') => ({ type: AUTH_LOGIN_REDIRECT, payload: from });
// « Créer un compte » : même flux, mais le serveur d'identité ouvre directement l'inscription.
export const signupRedirect = (from = '/account') => ({ type: AUTH_LOGIN_REDIRECT, payload: from, meta: { signup: true } });
export const refreshSession = () => ({ type: AUTH_REFRESH });
export const handleAuthCallback = () => ({ type: AUTH_CALLBACK });
// Session terminée localement, avec un message (ex. session expirée).
export const logout = (reason = null) => ({ type: LOGOUT, payload: reason });
// Bouton « Se déconnecter » : ferme aussi la session du serveur d'identité puis revient sur le site.
export const signout = () => ({ type: SIGNOUT });
