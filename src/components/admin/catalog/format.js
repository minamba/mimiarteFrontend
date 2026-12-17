// Petits formats communs aux écrans du catalogue.
export const formatPrice = (value) => (value == null || value === '' ? '—'
  : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Number(value) % 1 ? 2 : 0 }).format(value));

export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

// Déplace l'élément d'index i de dir (-1 / +1) ; renvoie la nouvelle liste ou null si impossible.
export const moveItem = (list, i, dir) => {
  const j = i + dir;
  if (j < 0 || j >= list.length) return null;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};
