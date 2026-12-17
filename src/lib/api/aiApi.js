import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin : création d'œuvres par IA (Claude écrit, kie.ai peint, le serveur crée les brouillons).
const url = `${API_BASE_URL}/api/admin/ai`;

export const getAiStatus = () => axios.get(`${url}/status`);
export const startAiGeneration = (data) => axios.post(`${url}/generations`, data);
export const getAiGeneration = (id) => axios.get(`${url}/generations/${id}`);
export const listAiGenerations = (limit = 10) => axios.get(`${url}/generations`, { params: { limit } });

// Fiche œuvre : crée le fichier d'impression HD en agrandissant l'image par l'IA (≈ 12 crédits kie.ai, 1 à 3 min).
export const createAiPrintFile = (artworkId) => axios.post(`${url}/artworks/${artworkId}/print-file`, null, { timeout: 15 * 60 * 1000 });

// Relance une génération avec exactement la même demande (consigne comprise) ; option : supprimer ses brouillons.
export const regenerateAiGeneration = (id, deleteDrafts) => axios.post(`${url}/generations/${id}/regenerate`, { deleteDrafts });

// Génération d'origine d'une œuvre (404 si l'œuvre n'a pas été créée par l'IA).
export const getArtworkGeneration = (artworkId) => axios.get(`${url}/artworks/${artworkId}/generation`);

// Fiche œuvre : nouvelle image d'après la fiche (titre, descriptions), mêmes proportions ; image du site et fichier HD remplacés.
export const regenerateArtworkImage = (artworkId) => axios.post(`${url}/artworks/${artworkId}/regenerate-image`);
