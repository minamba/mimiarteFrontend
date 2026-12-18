import axios from 'axios';
import { API_BASE_URL } from './config';
import { toForm } from './homeApi';

const url = `${API_BASE_URL}/api/collections`;

export const getCollections = () => axios.get(url);
export const addCollection = (data) => axios.post(url, data);
export const updateCollection = (data) => axios.put(url, data);
export const deleteCollection = (id) => axios.delete(`${url}/${id}`);
export const reorderCollections = (ids) => axios.put(`${url}/order`, { ids });
// « Vitrine » : la collection mise en avant dans la grande section de l'accueil (une seule ; on = false : aucune).
export const setCollectionShowcase = (id, on = true) => axios.put(`${url}/${id}/showcase`, { on });

export const uploadCollectionCover = (id, blob, alt, framing) => axios.put(`${url}/${id}/cover`, toForm(blob, alt, framing));
export const saveCollectionCoverSettings = (id, alt, framing) => axios.put(`${url}/${id}/cover/settings`, { alt, framing });
export const removeCollectionCover = (id) => axios.delete(`${url}/${id}/cover`);
