import axios from 'axios';
import { logout } from '../actions/authActions';
import { addMetaHeadersToCheckout } from '../analytics/metaServerEvents';

// Ajoute le jeton d'accès aux appels de l'Api et déconnecte si l'Api répond 401
// (jeton expiré, révoqué ou invalide). Branché une seule fois dans store.js.
export const setupHttp = (store) => {
  axios.interceptors.request.use((config) => {
    const token = store.getState().auth.accessToken;
    if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  // Création du paiement : consentement publicité et page, pour l'API Conversions de Meta (rien sans accord).
  axios.interceptors.request.use(addMetaHeadersToCheckout);

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401 && store.getState().auth.accessToken) {
        store.dispatch(logout('Votre session a expiré, reconnectez-vous.'));
      }
      // Compte banni, ou site en maintenance pour qui n'est pas de l'équipe : déconnexion immédiate,
      // avec le message neutre renvoyé par le serveur.
      const code = error.response?.data?.code;
      if (error.response?.status === 403 && (code === 'BANNI' || code === 'MAINTENANCE') && store.getState().auth.accessToken) {
        store.dispatch(logout(error.response.data.message));
      }
      return Promise.reject(error);
    }
  );
};
