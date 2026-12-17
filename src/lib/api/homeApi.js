import axios from 'axios';
import { API_BASE_URL } from './config';

const url = `${API_BASE_URL}/api/home/images`;

export const toForm = (blob, alt, framing) => {
  const form = new FormData();
  form.append('file', blob, 'image.webp');
  if (alt) form.append('alt', alt);
  if (framing) form.append('framing', JSON.stringify(framing));
  return form;
};

export const getHomeImages = () => axios.get(url);
export const uploadHomeImage = (key, blob, alt, framing) => axios.put(`${url}/${key}`, toForm(blob, alt, framing));
export const saveHomeImageSettings = (key, alt, framing) => axios.put(`${url}/${key}/settings`, { alt, framing });
export const resetHomeImage = (key) => axios.delete(`${url}/${key}`);
