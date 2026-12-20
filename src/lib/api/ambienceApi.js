import axios from 'axios';
import { API_BASE_URL } from './config';

// Sons d'ambiance des expositions (ArtWebApp/Mimiarte/Controllers/AmbientSoundsController.cs).
// Admin : rôle Admin + droit « expositions ». Erreurs : { message } en français, affiché tel quel.
const admin = `${API_BASE_URL}/api/admin/ambient-sounds`;

// Même limite que le serveur (AudioFormats.MaxBytes : 25 Mo).
export const MAX_SOUND_BYTES = 25 * 1024 * 1024;

// { sounds: [{ id, name, url, contentType, bytes, createdAt, collectionIds }], collections: [{ collectionId, slug, name, soundId }] }
export const getAmbientSounds = () => axios.get(admin);
// Corps = le fichier audio tel quel (reconnu par le serveur à ses octets). 201 : importé ; 200 : même fichier déjà présent.
export const uploadAmbientSound = (file, name, onProgress) => axios.post(admin, file, {
  params: { name },
  headers: { 'Content-Type': file.type || 'application/octet-stream' },
  onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)) : undefined,
});
export const renameAmbientSound = (id, name) => axios.put(`${admin}/${id}`, { name });
export const deleteAmbientSound = (id) => axios.delete(`${admin}/${id}`);
// soundId = null : la collection reprend l'ambiance par défaut des expositions.
export const setCollectionAmbientSound = (collectionId, soundId) => axios.put(`${admin}/collections/${collectionId}`, { soundId });

// Public : son de la collection ({ sound: { name, url, contentType } | null } ; null = ambiance par défaut).
export const getCollectionAmbientSound = (collectionSlug) =>
  axios.get(`${API_BASE_URL}/api/ambient-sounds/collection/${encodeURIComponent(collectionSlug)}`);
