import axios from 'axios';
import { API_BASE_URL } from './config';

// Promotions (ArtWebApp/Mimiarte/Controllers/PromotionsController.cs). Lecture publique de ce qui est en vigueur ;
// admin : droit « promotions » (super-admin d'office). Les prix remisés sont calculés par le serveur.
const pub = `${API_BASE_URL}/api/promotions`;
const admin = `${API_BASE_URL}/api/admin/promotions`;

// { visual: { mediaKind, desktopUrl, mobileUrl, posterUrl, mobilePosterUrl, width, height, mobileWidth, mobileHeight, alt, link } | null,
//   countdown: { mention, endsAt } | null, offers: [{ id, mention, target, targetKeys }] }
// Délai maximal (24/12/2026) : sans réponse en 2,5 s, la lecture échoue et le héros normal s'affiche (usePromotionsHome).
export const PROMOTIONS_HOME_TIMEOUT_MS = 2500;
export const getPromotionsHome = (lang) => axios.get(`${pub}/home`, { params: { lang }, timeout: PROMOTIONS_HOME_TIMEOUT_MS });
// { mention, endsAt, prices: [{ support, size, frame, mat, original, price, reference, mention }] }
export const getArtworkPromotion = (slug, lang) => axios.get(`${pub}/artworks/${encodeURIComponent(slug)}`, { params: { lang } });
// Cartes des listes : { artworks: [{ id, price, reference, mention }], collections: [{ id, price, reference, mention }] }
// (seulement ce qu'une offre en vigueur touche ; reference = prix barré légal, null = mention seule).
export const getCardPromotions = (lang) => axios.get(`${pub}/cards`, { params: { lang } });

export const getAdminPromotions = () => axios.get(admin);
export const createPromoVisual = (form) => axios.post(`${admin}/visuals`, form);
export const updatePromoVisual = (id, form) => axios.put(`${admin}/visuals/${id}`, form);
export const showPromoVisual = (id) => axios.post(`${admin}/visuals/${id}/show`);
export const hidePromoVisual = () => axios.post(`${admin}/visuals/hide`);
export const setPromoVisualVisibility = (id, visible) => axios.post(`${admin}/visuals/${id}/visibility`, { visible });
export const deletePromoVisual = (id) => axios.delete(`${admin}/visuals/${id}`);
export const createPromoOffer = (body) => axios.post(`${admin}/offers`, body);
export const updatePromoOffer = (id, body) => axios.put(`${admin}/offers/${id}`, body);
export const previewPromoOffer = (body) => axios.post(`${admin}/offers/preview`, body);
export const deletePromoOffer = (id) => axios.delete(`${admin}/offers/${id}`);
