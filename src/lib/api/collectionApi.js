import axios from 'axios';
import { API_BASE_URL } from './config';
import { toForm } from './homeApi';

const url = `${API_BASE_URL}/api/collections`;

// Dans l'admin, on demande aussi les collections DÉPUBLIÉES (le serveur ne les donne qu'à l'équipe) ; le site public
// ne reçoit que les collections en ligne.
const inAdmin = () => /^\/([a-z]{2}\/)?admin(\/|$)/.test(window.location.pathname);
export const getCollections = () => axios.get(url, inAdmin() ? { params: { includeDrafts: true } } : undefined);
export const addCollection = (data) => axios.post(url, data);
export const updateCollection = (data) => axios.put(url, data);
export const deleteCollection = (id) => axios.delete(`${url}/${id}`);
export const reorderCollections = (ids) => axios.put(`${url}/order`, { ids });
// « Vitrine » : la collection mise en avant dans la grande section de l'accueil (une seule ; on = false : aucune).
export const setCollectionShowcase = (id, on = true) => axios.put(`${url}/${id}/showcase`, { on });
// Publier / dépublier, comme une œuvre : dépubliée, la collection et ses œuvres disparaissent du site public.
export const setCollectionPublished = (id, on) => axios.put(`${url}/${id}/publish`, { on });

export const uploadCollectionCover = (id, blob, alt, framing) => axios.put(`${url}/${id}/cover`, toForm(blob, alt, framing));
export const saveCollectionCoverSettings = (id, alt, framing) => axios.put(`${url}/${id}/cover/settings`, { alt, framing });
export const removeCollectionCover = (id) => axios.delete(`${url}/${id}/cover`);
