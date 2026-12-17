import { useCallback, useEffect, useState } from 'react';

// Œuvres favorites (slugs), gardées dans le navigateur ; affichées sur la page « Favoris » (/wishlist).
const KEY = 'mimiarte.favoris';
const EVENT = 'mimiarte:favoris';

const read = () => {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

export default function useFavorites() {
  const [favorites, setFavorites] = useState(read);

  // Même liste dans tous les composants et onglets ouverts.
  useEffect(() => {
    const sync = () => setFavorites(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);

  const toggle = useCallback((slug) => {
    const list = read();
    const next = list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* stockage plein ou interdit */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { favorites, isFavorite: (slug) => favorites.includes(slug), toggle };
}
