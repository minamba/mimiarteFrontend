import axios from 'axios';
import { API_BASE_URL } from './config';

// Avis clients (Mimiarte/Controllers/ReviewsController.cs et AdminReviewsController.cs).

// ---------- Public
// params : { rating (1-5), photos (true), artwork (id d'œuvre), sort (recent | best | worst), page, pageSize }
// Réponse : { summary { average, count, distribution [{ stars, count }] }, items, found, page, pageSize, policy, reportReasons }
export const getReviews = (params) => axios.get(`${API_BASE_URL}/api/reviews`, { params });
// data : { reason, details, email }
export const reportReview = (id, data) => axios.post(`${API_BASE_URL}/api/reviews/${id}/report`, data);

// ---------- Formulaire « Donner votre avis » : lien signé de l'e-mail, ou espace client (connecté)
export const getReviewFormByToken = (token) => axios.get(`${API_BASE_URL}/api/reviews/order/${encodeURIComponent(token)}`);
export const submitReviewByToken = (token, artworkId, form) =>
  axios.post(`${API_BASE_URL}/api/reviews/order/${encodeURIComponent(token)}/artworks/${artworkId}`, form);
export const getMyReviewForm = (number) => axios.get(`${API_BASE_URL}/api/account/orders/${encodeURIComponent(number)}/reviews`);
export const submitMyReview = (number, artworkId, form) =>
  axios.post(`${API_BASE_URL}/api/account/orders/${encodeURIComponent(number)}/reviews/artworks/${artworkId}`, form);

// Champs du formulaire → multipart (les photos sont des Blob WebP préparés dans le navigateur).
// values : { rating, title, body, city, consent, keepPhotoIds: [], newPhotos: [{ blob }] }
export const toReviewForm = (values) => {
  const form = new FormData();
  form.append('rating', String(values.rating));
  form.append('title', values.title ?? '');
  form.append('body', values.body ?? '');
  form.append('city', values.city ?? '');
  form.append('consent', values.consent ? 'true' : 'false');
  (values.keepPhotoIds ?? []).forEach((id) => form.append('keepPhotoIds', String(id)));
  (values.newPhotos ?? []).forEach((p, i) => form.append('photos', p.blob, `photo-${i + 1}.webp`));
  return form;
};

// ---------- Admin (droit « avis »)
const admin = `${API_BASE_URL}/api/admin/reviews`;
// params : { status (en_attente | publie | refuse | signale), rating, q, page, pageSize }
export const searchAdminReviews = (params) => axios.get(admin, { params });
export const getReviewCounts = () => axios.get(`${admin}/counts`);
export const getAdminReview = (id) => axios.get(`${admin}/${id}`);
export const publishReview = (id) => axios.post(`${admin}/${id}/publish`);
export const rejectReview = (id, reason, note) => axios.post(`${admin}/${id}/reject`, { reason, note });
export const replyReview = (id, text) => axios.put(`${admin}/${id}/reply`, { text });
export const setReviewPhotoHidden = (id, photoId, hidden) => axios.put(`${admin}/${id}/photos/${photoId}`, { hidden });
export const resolveReviewReport = (id, reportId, resolution) => axios.post(`${admin}/${id}/reports/${reportId}/resolve`, { resolution });
