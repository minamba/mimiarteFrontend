import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/themes`;

export const getThemes = () => axios.get(url);
export const getThemeRules = () => axios.get(`${url}/rules`);
export const addTheme = (data) => axios.post(url, data);
export const updateTheme = (data) => axios.put(url, data);
export const deleteTheme = (id) => axios.delete(`${url}/${id}`);
