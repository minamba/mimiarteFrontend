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

// Fiche de l'œuvre (signalement d'Adam du 20/12/2026) : largeur affichée du tableau. La scène (.pdp__stage) prend 89vw
// jusqu'à 720 px, puis 50 % puis 55 % de min(89vw, 1390px) ; le cadre y occupe au plus 76 % (.pdp__frame).
// Même valeur pour toutes les images de la fiche (scène, vues miniatures, salons) : le navigateur choisit le même
// fichier et ne le télécharge qu'une fois. L'original reste le dernier choix du srcset (grands écrans très denses).
export const PDP_SIZES = '(max-width: 720px) 68vw, (max-width: 1120px) 34vw, (max-width: 1560px) 37vw, 580px';

// URL du plus petit candidat d'un srcset (« url 400w, url 800w, … ») large d'au moins minWidth px, sinon du plus large ;
// null sans srcset (œuvre sans vignette : l'appelant garde l'image pleine taille).
export const srcSetUrl = (srcSet, minWidth) => {
  const list = String(srcSet ?? '').split(',')
    .map((part) => part.trim().split(/\s+/))
    .filter(([url, w]) => url && /^\d+w$/.test(w ?? ''))
    .map(([url, w]) => ({ url, width: parseInt(w, 10) }))
    .sort((a, b) => a.width - b.width);
  if (!list.length) return null;
  return (list.find((c) => c.width >= minWidth) ?? list[list.length - 1]).url;
};
