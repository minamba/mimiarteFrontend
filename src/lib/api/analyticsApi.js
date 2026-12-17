import axios from 'axios';
import { API_BASE_URL } from './config';

// Identifiant Google Analytics 4 (null si non configuré). REACT_APP_GA_ID, s'il est défini, est prioritaire.
export const getAnalyticsConfig = () => axios.get(`${API_BASE_URL}/api/analytics/config`);

// params : { period: 7 | 30 | 90 | 365 } ou { from: 'AAAA-MM-JJ', to: 'AAAA-MM-JJ' }
export const getAnalyticsReport = (params) => axios.get(`${API_BASE_URL}/api/admin/analytics`, { params });
