import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/admin/customers`;

// Liste de TOUS les comptes (clients et équipe), avec rôle, bannissement et verrouillage (/api/admin/users).
// Mêmes champs que la liste des clients (id = fiche client), plus userId, role, isTeam, isSuperAdmin, isSelf,
// banned { reason, until, since } et lockedUntil.
// params : { q, segment (clients | equipe | bannis | undefined), offers (true | false | undefined),
//            sort (recent | oldest | name | seen), page, pageSize }
export const searchCustomers = (params) => axios.get(`${API_BASE_URL}/api/admin/users`, { params });
export const getCustomer = (id) => axios.get(`${url}/${id}`);

// Modification de la fiche par l'équipe, à la demande du client (droit « clients », tracée au journal d'audit).
export const updateCustomerContact = (id, data) => axios.put(`${url}/${id}/contact`, data);   // { firstName, lastName, phone }
export const setCustomerOffersEmail = (id, offersEmail) => axios.put(`${url}/${id}/offers-email`, { offersEmail });
export const setCustomerBillingAddress = (id, data) => axios.put(`${url}/${id}/billing-address`, data);   // { sameAsShipping, address }
export const addCustomerAddress = (id, data) => axios.post(`${url}/${id}/addresses`, data);
export const updateCustomerAddress = (id, addressId, data) => axios.put(`${url}/${id}/addresses/${addressId}`, data);
export const deleteCustomerAddress = (id, addressId) => axios.delete(`${url}/${id}/addresses/${addressId}`);
export const setCustomerFavoriteAddress = (id, addressId) => axios.put(`${url}/${id}/addresses/${addressId}/favorite`);

// Gestes du carnet d'un client, au format des composants partagés (components/addresses).
export const customerAddressApi = (id) => ({
  add: (data) => addCustomerAddress(id, data),
  update: (addressId, data) => updateCustomerAddress(id, addressId, data),
  remove: (addressId) => deleteCustomerAddress(id, addressId),
  favorite: (addressId) => setCustomerFavoriteAddress(id, addressId),
  billing: (data) => setCustomerBillingAddress(id, data),
});
