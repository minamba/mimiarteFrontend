import axios from 'axios';
import { API_BASE_URL } from './config';
import { toForm } from './homeApi';

const url = `${API_BASE_URL}/api/artworks`;

// Œuvres publiées (toutes, ou d'une collection : identifiant ou slug).
export const getArtworks = (collection) => axios.get(url, { params: collection ? { collection } : undefined });
export const getArtworkBySlug = (slug) => axios.get(`${url}/slug/${encodeURIComponent(slug)}`);

// --- Administration (brouillons compris)
export const getAllArtworks = () => axios.get(url, { params: { includeDrafts: true } });
export const addArtwork = (data) => axios.post(url, data);
export const updateArtwork = (data) => axios.put(url, data);
export const deleteArtwork = (id) => axios.delete(`${url}/${id}`);
export const reorderArtworks = (collectionId, ids) => axios.put(`${url}/order`, { collectionId, ids });
// « À l'honneur » (admin) : une seule œuvre à la fois ; on = false la retire.
export const setArtworkHonor = (id, on = true) => axios.put(`${url}/${id}/honor`, { on });

// Image de l'œuvre : le fichier, sa description et ses dimensions réelles (proportions du tableau).
export const uploadArtworkImage = (id, { blob, width, height }, alt) => {
  const form = toForm(blob, alt);
  form.append('width', String(width));
  form.append('height', String(height));
  return axios.put(`${url}/${id}/image`, form);
};
export const saveArtworkImageSettings = (id, alt, framing) => axios.put(`${url}/${id}/image/settings`, { alt, framing });

// Best-sellers : ordre des œuvres les plus vendues (ventes réelles, 90 jours) ; ranked = false : trop peu de ventes.
export const getBestSellers = () => axios.get(`${url}/best-sellers`);

// Options d'achat d'une œuvre et prix de chaque combinaison (calculés par le serveur).
export const getArtworkOffer = (slug) => axios.get(`${url}/slug/${encodeURIComponent(slug)}/offer`);

// Fichier d'impression HD (admin) : stockage privé, envoyé au fournisseur par lien temporaire.
export const uploadArtworkPrintFile = (id, file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return axios.put(`${url}/${id}/print-file`, form, {
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
  });
};
export const deleteArtworkPrintFile = (id) => axios.delete(`${url}/${id}/print-file`);
export const getArtworkPrintFileLink = (id) => axios.get(`${url}/${id}/print-file/link`);

// Fichiers d'impression SIGNÉS (P, M, G) d'une œuvre (admin, droit « fichiers-signes ») : tranches requises et présentes, dépôt.
const signedUrl = (id) => `${API_BASE_URL}/api/admin/artworks/${id}/print-files/signed`;
export const getArtworkSignedFiles = (id) => axios.get(signedUrl(id));
export const uploadArtworkSignedFile = (id, tranche, file, replaceImage, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return axios.put(`${signedUrl(id)}/${tranche}`, form, {
    params: replaceImage ? { remplacerImage: true } : undefined,
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
  });
};
