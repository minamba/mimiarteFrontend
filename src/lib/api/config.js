// En dev : http://localhost:5258 (.env.development).
// En prod : vide → appels relatifs (/api/...) sur la même origine que le backend.
export const API_BASE_URL = process.env.REACT_APP_API_URL ?? 'http://localhost:5258';

// Exemple de fichier par entité (src/lib/api/artworkApi.js) :
// import axios from 'axios';
// import { API_BASE_URL } from './config';
// export const getArtworks = (params) => axios.get(`${API_BASE_URL}/api/artworks`, { params });
