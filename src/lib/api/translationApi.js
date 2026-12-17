import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/admin/translations`;

// Traductions d'une œuvre (kind = 'artwork') ou d'une collection ('collection').
export const getTranslations = (kind, id) => axios.get(`${url}/${kind}/${id}`);
export const saveTranslation = (kind, id, lang, field, value) => axios.put(`${url}/${kind}/${id}/${lang}/${field}`, { value });
export const retranslate = (kind, id) => axios.post(`${url}/${kind}/${id}/retranslate`, null, { timeout: 120000 });
