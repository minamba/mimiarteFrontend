import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/contact`;

// Formulaire de contact : le message part dans la boîte Support (le client reçoit un accusé de réception).
export const sendContact = (data) => axios.post(url, data);
