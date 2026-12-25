import axios from 'axios';
import { API_BASE_URL } from './config';

// Panier, paiement et suivi de commande (côté client). Les prix sont TOUJOURS calculés par le serveur :
// le navigateur n'envoie que les œuvres, leurs options et les quantités.

// Ligne de panier → ligne envoyée au serveur (sans aucun prix).
export const toCheckoutLine = (item) => ({
  artworkId: item.artworkId ?? undefined,
  slug: item.slug,
  support: item.options?.support,
  size: item.options?.size,
  frame: item.options?.frame,
  mat: item.options?.mat ?? null,
  quantity: item.quantity,
});

// country : pays de livraison choisi (frais et délai de ce pays ; absent = France).
// lang : langue du site (mention des offres dans cette langue ; absente = français).
// promoCode / email (24/12/2026) : code promo du panier et e-mail s'il est déjà connu (contrôles possibles au panier) ;
// la réponse porte alors promoCode { code, valid, discount, stackable, errorCode, error } et, par ligne, codeDiscountUnit.
export const quoteCart = (items, country, lang, { promoCode = null, email = null } = {}) => axios.post(`${API_BASE_URL}/api/checkout/quote`, {
  lines: items.map(toCheckoutLine), ...(country ? { country } : {}), language: lang, promoCode: promoCode || null, email: email || null,
});

// Zones de livraison (pays, frais, délais, mention douane) : page « Livraison internationale ».
export const getShippingZones = () => axios.get(`${API_BASE_URL}/api/checkout/shipping`);

// data : { lines, email, firstName, lastName, phone, acceptTerms,
//          shippingAddressId | shippingAddress { label, firstName, lastName, company, line1, line2, postalCode, city, country, phone }, saveShippingAddress,
//          billingSameAsShipping, useAccountBilling, billingAddress, saveBillingAddress, promoCode }
// Code promo refusé à la commande : 400 { code: 'PROMO_…', message }.
export const createCheckout = (data) => axios.post(`${API_BASE_URL}/api/checkout`, data);

// Paiement de test (développement sans clé Stripe uniquement).
export const confirmTestPayment = (number, token, success = true) => axios.post(`${API_BASE_URL}/api/checkout/test-payment`, { number, token, success });

// Espace client (connecté).
export const getMyOrders = () => axios.get(`${API_BASE_URL}/api/account/orders`);
export const getMyOrder = (number) => axios.get(`${API_BASE_URL}/api/account/orders/${encodeURIComponent(number)}`);

// Suivi sans compte : lien reçu dans l'e-mail de confirmation.
export const trackOrder = (token) => axios.get(`${API_BASE_URL}/api/orders/track/${encodeURIComponent(token)}`);
