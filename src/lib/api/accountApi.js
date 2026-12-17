import axios from 'axios';
import { API_BASE_URL } from './config';

// Espace client : toujours la fiche du client connecté (identifié par son jeton).
const url = `${API_BASE_URL}/api/account`;

export const getAccount = () => axios.get(url);
export const updateAccount = (data) => axios.put(url, data);
export const updatePreferences = (data) => axios.put(`${url}/preferences`, data);

// Carnet d'adresses du client connecté. Chaque appel renvoie le carnet à jour :
// { shipping: [adresse…] (favorite en premier), billing, billingSameAsShipping, effectiveBilling, maxShipping, shippingCountries }
// adresse : { id, label, firstName, lastName, company, line1, line2, postalCode, city, country, phone, isDefault }
export const getAddresses = () => axios.get(`${url}/addresses`);
export const addAddress = (data) => axios.post(`${url}/addresses`, data);
export const updateAddress = (id, data) => axios.put(`${url}/addresses/${id}`, data);
export const deleteAddress = (id) => axios.delete(`${url}/addresses/${id}`);
export const setFavoriteAddress = (id) => axios.put(`${url}/addresses/${id}/favorite`);
// data : { sameAsShipping, address }
export const setBillingAddress = (data) => axios.put(`${url}/billing-address`, data);

// Les mêmes gestes, au format attendu par les composants partagés du carnet (components/addresses).
export const accountAddressApi = {
  add: addAddress,
  update: updateAddress,
  remove: deleteAddress,
  favorite: setFavoriteAddress,
  billing: setBillingAddress,
};

// Suggestions d'adresses (IGN pour la France, Geoapify ailleurs), dans le pays choisi : { items: [{ label, line1, postalCode, city }] }.
export const suggestAddresses = (q, country, lang) => axios.get(`${API_BASE_URL}/api/addresses/suggest`, { params: { q, country, lang } });
