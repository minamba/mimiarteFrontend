import axios from 'axios';
import { API_BASE_URL } from './config';

// Promotions (ArtWebApp/Mimiarte/Controllers/PromotionsController.cs). Lecture publique de ce qui est en vigueur ;
// admin : droit « promotions » (super-admin d'office). Les prix remisés sont calculés par le serveur.
// 24/12/2026 : le visuel promo à la place du héros est abandonné (onglet Promotions refait) : le site ne lit plus
// /api/promotions/home ; les promotions s'affichent dans le bandeau sous la barre de navigation.
const pub = `${API_BASE_URL}/api/promotions`;
const admin = `${API_BASE_URL}/api/admin/promotions`;
const codes = `${API_BASE_URL}/api/admin/promo-codes`;

// Bandeau sous la navigation : { items: [{ id, text, link, collectionSlug, artworkSlug, endsAt }] } (offres actives
// avec « afficher dans le bandeau » ; texte de la langue demandée, sinon français). Délai maximal : sans réponse en
// 4 s, pas de bandeau (jamais de blocage de la page).
export const PROMO_BANNER_TIMEOUT_MS = 4000;
export const getPromoBanner = (lang) => axios.get(`${pub}/banner`, { params: { lang }, timeout: PROMO_BANNER_TIMEOUT_MS });
// { mention, endsAt, prices: [{ support, size, frame, mat, original, price, reference, mention }] }
export const getArtworkPromotion = (slug, lang) => axios.get(`${pub}/artworks/${encodeURIComponent(slug)}`, { params: { lang } });
// Cartes des listes : { artworks: [{ id, price, reference, mention }], collections: [{ id, price, reference, mention }] }
// (seulement ce qu'une offre en vigueur touche ; reference = prix barré légal, null = mention seule).
export const getCardPromotions = (lang) => axios.get(`${pub}/cards`, { params: { lang } });

// Admin · Promotions : { offers: [{ offer, activeNow }], events } (offer : … bannerTexts, showInBanner).
export const getAdminPromotions = () => axios.get(admin);
export const createPromoOffer = (body) => axios.post(`${admin}/offers`, body);
export const updatePromoOffer = (id, body) => axios.put(`${admin}/offers/${id}`, body);
export const previewPromoOffer = (body) => axios.post(`${admin}/offers/preview`, body);
export const deletePromoOffer = (id) => axios.delete(`${admin}/offers/${id}`);
// Historique (promotions + codes) : { items, total, page, pageSize (100), pages } ; DELETE vide tout.
export const getPromoEvents = (page = 1) => axios.get(`${admin}/events`, { params: { page } });
export const clearPromoEvents = () => axios.delete(`${admin}/events`);

// Admin · Codes promo (même droit que Promotions).
// { codes: [{ id, code, description, kind, value, scope, targetKeys, stackable, firstOrderOnly, maxUses, startsAt, endsAt,
//             enabled, uses, reserved, status }] } ; status = active | scheduled | expired | disabled | exhausted.
export const getPromoCodes = () => axios.get(codes);
export const createPromoCode = (body) => axios.post(codes, body);            // 409 PROMO_CODE_TAKEN
export const updatePromoCode = (id, body) => axios.put(`${codes}/${id}`, body);
export const deletePromoCode = (id) => axios.delete(`${codes}/${id}`);       // 409 PROMO_CODE_USED
// { items: [{ orderNumber, email, customerName, discount, status, at, flagged }] }
export const getPromoCodeRedemptions = (id) => axios.get(`${codes}/${id}/redemptions`);
