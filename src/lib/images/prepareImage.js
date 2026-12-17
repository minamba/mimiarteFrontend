// Prépare une image dans le navigateur avant envoi :
// - vérifie le format (JPEG, PNG, WebP) et la taille d'origine ;
// - réduit la largeur au maximum utile pour l'emplacement ;
// - convertit en WebP (bien plus léger), sans jamais agrandir une petite image.
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

export class ImagePrepareError extends Error {}

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new ImagePrepareError('Impossible de lire cette image.'));
    };
    img.src = objectUrl;
  });

// maxSide : limite aussi le plus grand côté (utile pour les tableaux en format portrait).
export async function prepareImage(file, { maxWidth = 1600, maxSide = Infinity, minWidth = 0, quality = 0.82 } = {}) {
  if (!file) throw new ImagePrepareError('Aucun fichier choisi.');
  if (!ACCEPTED.includes(file.type)) throw new ImagePrepareError('Format non pris en charge : utilisez une image JPEG, PNG ou WebP.');
  if (file.size > MAX_INPUT_BYTES) throw new ImagePrepareError('Image trop lourde (30 Mo maximum).');

  const { img, objectUrl } = await loadImage(file);
  try {
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.round(img.naturalWidth * scale);
    const height = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob) throw new ImagePrepareError('La conversion de l’image a échoué.');

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
      width,
      height,
      originalBytes: file.size,
      lowResolution: minWidth > 0 && img.naturalWidth < minWidth,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const formatBytes = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
