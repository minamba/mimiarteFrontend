import axios from 'axios';
import { API_BASE_URL } from './config';

// Expositions virtuelles (back E1, ArtWebApp/Mimiarte/Controllers/ExhibitionsController.cs).
// Admin : rôle Admin + droit « expositions ». Les erreurs du serveur arrivent telles quelles : { code, message }
// (messages déjà en français : EXPOSITION_DEJA_PUBLIEE, TRANSITION_INTERDITE, REGLAGES_INVALIDES, IMPORT_INVALIDE…).
const admin = `${API_BASE_URL}/api/admin/exhibitions`;

// Taille maximale du JSON importé (ExhibitionImport.MaxBytes côté serveur : 1 Mo).
export const MAX_IMPORT_BYTES = 1024 * 1024;

// { exhibitions: [...], collections: [{ collectionId, slug, name, publishedArtworks, exhibition, code, reason }] }
export const getExhibitions = () => axios.get(admin);
// Fiche complète (config comprise) et ses paramètres réglables (listes fermées lues dans le JSON).
export const getExhibition = (id) => axios.get(`${admin}/${id}`);
// { title: { fr, en… }, collectionId: number | null, settings: { clé: valeur } }
export const updateExhibition = (id, data) => axios.put(`${admin}/${id}`, data);
// Corps = le JSON de l'exposition (objet). 201 : créée en brouillon ; 200 : configuration mise à jour, état inchangé.
export const importExhibition = (json) => axios.post(`${admin}/import`, json);
export const publishExhibition = (id) => axios.post(`${admin}/${id}/publish`);
export const withdrawExhibition = (id) => axios.post(`${admin}/${id}/withdraw`);
// Suppression : brouillon ou retirée seulement (409 si publiée ou par défaut) ; les collections qui l'avaient choisie
// repassent en « Automatique ».
export const deleteExhibition = (id) => axios.delete(`${admin}/${id}`);

// Décor GLB (E4) : octets bruts en model/gltf-binary (le serveur vérifie les octets, pas le nom), 10 Mo au plus.
// 200 : { url, sha256, bytes, warnings, exhibition } ; 400 SCENE_INVALIDE (message exact). DELETE : retour au procédural.
export const MAX_SCENE_BYTES = 10 * 1024 * 1024;
export const uploadExhibitionScene = (id, file) => axios.post(`${admin}/${id}/scene`,
  new Blob([file], { type: 'model/gltf-binary' }), { headers: { 'Content-Type': 'model/gltf-binary' } });
export const clearExhibitionScene = (id) => axios.delete(`${admin}/${id}/scene`);

// Réglages par collection (validés contre les listes de l'exposition par défaut).
const settingsUrl = (collectionId) => `${API_BASE_URL}/api/admin/collections/${collectionId}/exhibition-settings`;
export const getCollectionExhibitionSettings = (collectionId) => axios.get(settingsUrl(collectionId));
export const saveCollectionExhibitionSettings = (collectionId, settings) => axios.put(settingsUrl(collectionId), settings);

// Exposition choisie pour une collection : n'importe quelle exposition (partageable), null = règle automatique.
// 200 : ligne de la collection recalculée { collectionId, exhibition, code, reason, chosenExhibitionId, exhibitionId… }.
export const setCollectionExhibition = (collectionId, exhibitionId) =>
  axios.put(`${API_BASE_URL}/api/admin/collections/${collectionId}/exhibition`, { exhibitionId });

// Aperçu d'une exposition (brouillon compris), même forme que l'exposition publique. collectionId (bouton « Explorer ») :
// œuvres publiées de cette collection si elle en a au moins 2, sinon œuvres de démonstration du catalogue.
export const getExhibitionPreview = (id, collectionId = null) =>
  axios.get(`${admin}/${id}/preview`, collectionId ? { params: { collection: collectionId } } : undefined);

// Exposition publique d'une collection (servira au moteur, E3).
export const getCollectionExhibition = (collectionSlug) =>
  axios.get(`${API_BASE_URL}/api/exhibitions/collection/${encodeURIComponent(collectionSlug)}`);
