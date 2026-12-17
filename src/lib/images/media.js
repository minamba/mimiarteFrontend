import { API_BASE_URL } from '../api/config';

// Les images envoyées depuis l'admin sont servies par l'Api sous /media.
// En dev, l'Api est sur un autre port : on préfixe son adresse. En prod (même domaine), l'URL reste relative.
export const mediaUrl = (path) => {
  if (!path) return null;
  return path.startsWith('/media/') ? `${API_BASE_URL}${path}` : path;
};
