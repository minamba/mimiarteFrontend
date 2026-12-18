import { API_BASE_URL } from '../api/config';

// Les images envoyées depuis l'admin sont servies par l'Api sous /media.
// En dev, l'Api est sur un autre port : on préfixe son adresse. En prod (même domaine), l'URL reste relative.
export const mediaUrl = (path) => {
  if (!path) return null;
  return path.startsWith('/media/') ? `${API_BASE_URL}${path}` : path;
};

// Vignettes WebP d'une œuvre (API : imageThumbnails [{ width, url }], 400 / 800 / 1200 px, jamais plus que l'original)
// → attribut srcset des cartes et grilles. L'image pleine taille est ajoutée en dernier choix (écrans très larges).
// Aucune vignette (œuvre pas encore rattrapée) : null, l'image garde son seul src (imagePath).
export const thumbnailSrcSet = (thumbnails, imagePath, imageWidth) => {
  const list = (thumbnails ?? []).filter((t) => t?.url && t.width > 0).sort((a, b) => a.width - b.width);
  if (!list.length) return null;
  const parts = list.map((t) => `${mediaUrl(t.url)} ${t.width}w`);
  const largest = list[list.length - 1].width;
  if (imagePath && imageWidth > largest) parts.push(`${mediaUrl(imagePath)} ${imageWidth}w`);
  return parts.join(', ');
};

// Largeur affichée d'une carte de grille (« sizes ») : la grille justifiée (App.css, .cpage__item) donne à chaque carte
// une largeur proportionnelle à son rapport largeur / hauteur ; 2 à 4 cartes par ligne selon l'écran.
export const cardSizes = (ratio) => {
  const r = Math.min(2.5, Math.max(0.5, Number(ratio) || 1));
  const vw = (k) => `${Math.min(100, Math.round(k * r))}vw`;
  return `(max-width: 700px) ${vw(50)}, (max-width: 1200px) ${vw(34)}, ${Math.round(400 * r)}px`;
};
