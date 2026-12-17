import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/admin/orders`;

// params : { q, status, client, sort (recent | oldest | total | status), page, pageSize }
export const searchOrders = (params) => axios.get(url, { params });
export const getOrder = (id) => axios.get(`${url}/${id}`);

// Actions : chacune renvoie la fiche à jour.
// confirmUncertain : l'équipe a vérifié chez le fabricant qu'un envoi resté sans réponse n'y a pas créé la commande.
export const resubmitOrder = (id, confirmUncertain = false) =>
  axios.post(`${url}/${id}/resubmit`, null, confirmUncertain ? { params: { confirmUncertain: true } } : undefined);
export const syncOrder = (id) => axios.post(`${url}/${id}/sync`);
export const setOrderTracking = (id, data) => axios.put(`${url}/${id}/tracking`, data);
// « Changer le statut » : n'importe quelle étape (y compris en arrière) ; notifyCustomer = e-mail d'expédition / de livraison.
export const advanceOrder = (id, status, notifyCustomer = true) => axios.post(`${url}/${id}/advance`, { status, notifyCustomer });
// Commande gérée à la main : ni le fabricant ni le transporteur ne changent plus son statut.
export const setOrderAutoUpdate = (id, locked) => axios.put(`${url}/${id}/auto-update`, { locked });
// notifyCustomer : e-mail « commande annulée » (sans remboursement ; un remboursement a toujours son e-mail).
export const cancelOrder = (id, refund, reason, notifyCustomer = true) => axios.post(`${url}/${id}/cancel`, { refund, reason, notifyCustomer });
// Coordonnées et adresses (pas les œuvres ni les prix) ; data.notifyCustomer : e-mail « commande modifiée ».
export const updateOrderDetails = (id, data) => axios.put(`${url}/${id}/details`, data);
// Suppression définitive : seulement une commande jamais réellement payée (sinon le serveur refuse).
export const deleteOrder = (id) => axios.delete(`${url}/${id}`);
export const setOrderNote = (id, note, clearAttention = false) => axios.put(`${url}/${id}/note`, { note, clearAttention });
