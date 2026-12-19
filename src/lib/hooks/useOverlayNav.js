import { useEffect, useSyncExternalStore } from 'react';

// Menu du site posé en transparence sur un grand visuel de haut de page (accueil, page d'une collection).
// La page qui affiche ce visuel le demande (useOverlayNav(true)) ; dès qu'elle disparaît (page introuvable, chargement,
// autre page), le menu redevient normal. Un compteur permet à plusieurs composants de le demander sans se gêner.
let requests = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => requests > 0;

export const useOverlayNavRequested = () => useSyncExternalStore(subscribe, snapshot, () => false);

export default function useOverlayNav(active) {
  useEffect(() => {
    if (!active) return undefined;
    requests += 1;
    emit();
    return () => { requests -= 1; emit(); };
  }, [active]);
}
