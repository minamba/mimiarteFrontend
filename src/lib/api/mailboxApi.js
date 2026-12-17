import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin · Messagerie (repris de School IA, « Mails › Messagerie ») : « Ma boîte » (mailbox = 'moi') ou « Support »
// (mailbox = 'support'), dossiers 'reception' | 'envoyes' | 'brouillons'.
const url = `${API_BASE_URL}/api/admin/mailbox`;

export const getMailboxAccount = () => axios.get(`${url}/account`);
export const connectMailbox = (address, password) => axios.put(`${url}/account`, { address, password });
export const disconnectMailbox = () => axios.delete(`${url}/account`);
// Boîte Support (super-admin) : mot de passe essayé puis gardé chiffré sur le serveur, jamais renvoyé.
export const connectSupportMailbox = (password) => axios.put(`${url}/account/support`, { password });
export const disconnectSupportMailbox = () => axios.delete(`${url}/account/support`);
export const getMailboxContacts = () => axios.get(`${url}/contacts`);

export const getMessages = (mailbox, folder, page) => axios.get(url, { params: { mailbox, folder, page } });
export const getMailboxCounters = (mailbox) => axios.get(`${url}/counters`, { params: { mailbox } });
export const deleteMessages = (ids, mailbox, folder) => axios.post(`${url}/delete`, { ids }, { params: { mailbox, folder } });

export const getMessage = (id, images, mailbox, folder) => axios.get(`${url}/${id}`, { params: { images, mailbox, folder } });
export const downloadAttachment = (id, name, mailbox, folder) =>
  axios.get(`${url}/${id}/attachment`, { params: { name, mailbox, folder }, responseType: 'blob' });
export const markMessageRead = (id, read, mailbox, folder) => axios.post(`${url}/${id}/read`, null, { params: { read, mailbox, folder } });
export const markAllRead = (mailbox, folder) => axios.post(`${url}/read-all`, null, { params: { mailbox, folder } });

// { body, cc: [], bcc: [] }
export const replyToMessage = (id, data, mailbox) => axios.post(`${url}/${id}/reply`, data, { params: { mailbox } });
// Aperçu d'une réponse, composée comme à l'envoi (salutation, signature, citation, pied) — rien n'est envoyé.
export const previewReply = (id, data, mailbox) => axios.post(`${url}/${id}/reply/preview`, data, { params: { mailbox } });

// Brouillons : une réponse (originId) ou un nouveau message (id). Texte vide : brouillon effacé.
export const getReplyDraft = (originId, mailbox) => axios.get(`${url}/drafts/reply/${originId}`, { params: { mailbox } });
export const getDraft = (id, mailbox) => axios.get(`${url}/drafts/${id}`, { params: { mailbox } });
export const saveDraft = (draft, mailbox) => axios.put(`${url}/drafts`, draft, { params: { mailbox } });

// Modèles de diffusion proposés dans « Nouveau message » (School IA : la colonne « Templates » d'« Écrire à un parent »).
export const getMailboxTemplates = () => axios.get(`${url}/templates`);
// Aperçu d'un nouveau message, composé par le serveur comme à l'envoi (rien n'est envoyé).
export const previewNewMessage = (data, mailbox) => axios.post(`${url}/preview`, data, { params: { mailbox } });
export const getMailboxTemplate = (id) => axios.get(`${url}/templates/${id}`);

// Nouveau message : { to, cc: [], bcc: [], subject, body, draftId, documents: File[], templateId?, html?, fullHtml? }
// templateId : les images et documents du modèle sont joints, ses variables remplacées pour le destinataire.
// fullHtml : le mode « HTML complet » (School IA) — html part tel quel, sans gabarit, salutation ni signature.
export const sendNewMessage = ({
  to, cc = [], bcc = [], subject, body, draftId, documents = [], templateId, html, fullHtml = false,
}, mailbox) => {
  const form = new FormData();
  form.append('to', to);
  form.append('subject', subject);
  form.append('body', body ?? '');
  if (fullHtml) {
    form.append('fullHtml', 'true');
    form.append('html', html ?? '');
  }
  cc.forEach((a) => form.append('cc', a));
  bcc.forEach((a) => form.append('bcc', a));
  if (draftId) form.append('draftId', String(draftId));
  if (templateId) form.append('templateId', String(templateId));
  documents.forEach((f) => form.append('documents', f));
  return axios.post(`${url}/send`, form, { params: { mailbox } });
};
