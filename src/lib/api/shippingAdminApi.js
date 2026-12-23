import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin « Livraison » : tarifs par pays et par taille vendue, chargement des grilles Printumo (aperçu puis Appliquer), historique.
const url = `${API_BASE_URL}/api/admin/shipping`;

export const getShippingAdmin = () => axios.get(url);
export const getShippingHistory = () => axios.get(`${url}/history`);
export const updateShippingRate = (country, tier, data) => axios.put(`${url}/${country}/${tier}`, data);
export const resolveShippingRate = (country, tier, accept) => axios.post(`${url}/${country}/${tier}/resolve`, null, { params: { accept } });
export const loadPrintumoRates = () => axios.post(`${url}/load`);
export const applyPrintumoRates = (runId) => axios.post(`${url}/load/${runId}/apply`);
export const applyNonEuRule = (data) => axios.post(`${url}/non-eu-rule`, data);
