import axios from 'axios';
import { API_BASE_URL } from './config';

export const getSiteMode = () => axios.get(`${API_BASE_URL}/api/site/mode`);
export const getAdminSiteMode = () => axios.get(`${API_BASE_URL}/api/admin/site/mode`);
export const updateSiteMode = (data) => axios.put(`${API_BASE_URL}/api/admin/site/mode`, data);
