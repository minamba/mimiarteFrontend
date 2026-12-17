import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin : grille de coûts du fournisseur, journal des mises à jour, import manuel.
const url = `${API_BASE_URL}/api/admin/pricing`;

export const getPricingAdmin = () => axios.get(url);
export const importPricing = () => axios.post(`${url}/import`);
export const updatePrintCost = (id, data) => axios.put(`${url}/costs/${id}`, data);

// Prix conseillés (TTC) et marges (HT) pour une image aux proportions données, au prix saisi.
export const getPriceAdvice = (ratio, price, pixels) => axios.get(`${url}/advice`, {
  params: { ratio, price: price || undefined, width: pixels?.width, height: pixels?.height, hd: pixels?.hd || undefined },
});

// Statut fiscal (micro-entreprise en franchise, micro assujettie à la TVA, société) : change le calcul des marges.
export const updateFiscalProfile = (status, socialRatePercent) => axios.put(`${url}/fiscal`, { status, socialRatePercent });

// Repères de prix de marché (prix d'un 30 × 20 cm par support, niveau « Conseillé ») : tous les prix suivent.
export const updateMarketProfile = (paperAnchor, canvasAnchor) => axios.put(`${url}/market`, { paperAnchor, canvasAnchor });
