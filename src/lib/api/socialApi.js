import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin · Réseaux (ArtWebApp/Mimiarte/Controllers/SocialController.cs). Droit « reseaux » ; « Prêt » : droit
// « reseaux-validation ». Le jeton Meta reste sur le serveur. Erreurs : { code, message } en français.
const admin = `${API_BASE_URL}/api/admin/social`;

// { canValidate, publishMode, networks: [{ key, name, short, kinds, connectHint, connected, canPublish }], statuses }
export const getSocialNetworks = () => axios.get(`${admin}/networks`);
// { configured:false } => « Compte à connecter ». error = message exact de Meta. refresh = vide le cache.
export const getInstagramOverview = (days = 28, refresh = false) =>
  axios.get(`${admin}/instagram/overview`, { params: { days, refresh } });
export const instagramThumbnailUrl = (mediaId) => `${admin}/instagram/media/${encodeURIComponent(mediaId)}/thumbnail`;
export const getBestTimes = () => axios.get(`${admin}/best-times`);

export const listSocialPosts = (from, to) => axios.get(`${admin}/posts`, { params: { from, to } });
export const getSocialPost = (id) => axios.get(`${admin}/posts/${id}`);
export const createSocialPost = (body) => axios.post(`${admin}/posts`, body);
export const updateSocialPost = (id, body) => axios.put(`${admin}/posts/${id}`, body);
export const deleteSocialPost = (id) => axios.delete(`${admin}/posts/${id}`);
// Boutons d'état : { status: 'Brouillon'|'AValider'|'ValideParMins'|'Publie'|'Annule', permalink?, mediaId?, contentHash? }
// « Prêt » (ValideParMins) : contentHash = empreinte de la fiche affichée ; 409 ETAT_CHANGE si le contenu a changé.
export const setSocialPostStatus = (id, body) => axios.post(`${admin}/posts/${id}/status`, body);
export const moveSocialPost = (id, scheduledAtParis) => axios.post(`${admin}/posts/${id}/move`, { scheduledAtParis });
// Transitions : reject, schedule ({ scheduledAtParis }), unschedule, retry, link.
export const socialPostAction = (id, action, body) => axios.post(`${admin}/posts/${id}/${action}`, body || {});
export const importSocialCsv = (text) => axios.post(`${admin}/posts/import`, text, { headers: { 'Content-Type': 'text/csv' } });
// { items: [{ artworkId, title }], network, kind, startParis, perDay, label, owner }
export const createBulkIdeas = (body) => axios.post(`${admin}/posts/bulk-ideas`, body);

export const getSocialLabels = () => axios.get(`${admin}/labels`);
export const createSocialLabel = (body) => axios.post(`${admin}/labels`, body);
export const updateSocialLabel = (id, body) => axios.put(`${admin}/labels/${id}`, body);
export const deleteSocialLabel = (id) => axios.delete(`${admin}/labels/${id}`);
