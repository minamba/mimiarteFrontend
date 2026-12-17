import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin · E-mails (modèles, aperçu, destinataires, envoi), historique et signatures ; désinscription publique.
const url = `${API_BASE_URL}/api/admin/emails`;
const html = { responseType: 'text', transformResponse: (d) => d };

export const getEmailSettings = () => axios.get(`${url}/settings`);

// nature : 'diffusion' (par défaut) ou 'automatique' — les deux onglets du panneau « Templates ».
export const getEmailTemplates = (nature) => axios.get(`${url}/templates`, nature ? { params: { nature } } : undefined);
export const getEmailTemplate = (id) => axios.get(`${url}/templates/${id}`);
export const createEmailTemplate = (data) => axios.post(`${url}/templates`, data);
export const updateEmailTemplate = (id, data) => axios.put(`${url}/templates/${id}`, data);
export const deleteEmailTemplate = (id) => axios.delete(`${url}/templates/${id}`);
export const addEmailPiece = (id, kind, file) => {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  return axios.post(`${url}/templates/${id}/pieces`, form);
};
export const deleteEmailPiece = (id, pieceId) => axios.delete(`${url}/templates/${id}/pieces/${pieceId}`);

// Courriels automatiques : programmation { active, purpose, trigger, delayValue, delayUnit, sendHour, frequency, weekDay,
// monthDay, segments }, aperçu et test à soi-même (valeurs d'exemple pour les variables).
export const saveEmailAutomation = (id, data) => axios.put(`${url}/templates/${id}/automation`, data);
export const previewEmailAutomation = (id) => axios.post(`${url}/templates/${id}/automation/preview`, null, html);
export const sendEmailAutomationTest = (id) => axios.post(`${url}/templates/${id}/automation/test`);

// composition : { templateId?, subject, title, body, promotion, sign }
export const previewEmail = (composition) => axios.post(`${url}/preview`, composition, html);
export const sendTestEmail = (composition) => axios.post(`${url}/test`, composition);

// { promotion, segments: [], subject? }
export const getEmailAudience = (data) => axios.post(`${url}/audience`, data);
export const getAlreadyServed = (data) => axios.post(`${url}/already-served`, data);
export const searchEmailRecipients = (q) => axios.get(`${url}/recipients`, { params: { q } });

// { templateId, promotion, segments, excluded, sign }
export const sendEmailCampaign = (data) => axios.post(`${url}/send`, data);
export const getEmailCampaignState = () => axios.get(`${url}/send/state`);
// { templateId, promotion, customerId?, email?, sign }
export const sendEmailToOne = (data) => axios.post(`${url}/send-one`, data);

// Historique : params { q, from, to, kind, status }
export const getEmailHistory = (params) => axios.get(`${url}/history`, { params });
export const getEmailHistoryPreview = (id) => axios.get(`${url}/history/${id}/preview`, html);
export const deleteEmailHistoryLine = (id) => axios.delete(`${url}/history/${id}`);
export const clearEmailHistory = () => axios.delete(`${url}/history`);

// Signatures (super-admin)
export const getSignatures = () => axios.get(`${url}/signatures`);
export const createSignature = (data) => axios.post(`${url}/signatures`, data);
export const updateSignature = (id, data) => axios.put(`${url}/signatures/${id}`, data);
export const deleteSignature = (id) => axios.delete(`${url}/signatures/${id}`);
export const previewSignature = (data) => axios.post(`${url}/signatures/preview`, data, html);
export const assignSignature = (userId, signatureId) => axios.put(`${url}/signatures/assign/${encodeURIComponent(userId)}`, { signatureId });
export const previewSignerSignature = (userId) => axios.get(`${url}/signatures/signers/${encodeURIComponent(userId)}/preview`, html);

// Désinscription des offres (page publique, sans connexion)
const unsub = `${API_BASE_URL}/api/emails/unsubscribe`;
export const readUnsubscribe = (token) => axios.get(unsub, { params: { token } });
export const confirmUnsubscribe = (token) => axios.post(unsub, { token });
export const undoUnsubscribe = (token, undoToken) => axios.post(`${unsub}/undo`, { token, undoToken });

// Signatures : ce qu'elles affichent par compte ou pour la boîte Support (userId = 'support') — fonction et adresse.
export const setSignatureDisplay = (userId, title, email) =>
  axios.put(`${url}/signatures/display/${encodeURIComponent(userId)}`, { title, email });
