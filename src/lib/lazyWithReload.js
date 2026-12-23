import { lazy } from 'react';

// Morceaux chargés à part (React.lazy) et mise en ligne : après une MEP, l'onglet ouvert garde l'ancien main.js, qui
// demande des morceaux dont le nom (empreinte) n'existe plus sur le serveur → ChunkLoadError et page blanche.
// Remède : recharger la page UNE seule fois (elle récupère le nouveau main.js). Garde en sessionStorage contre les
// boucles : si le même morceau échoue encore après le rechargement, l'erreur remonte normalement (pas de 2e rechargement).
// La garde est retirée quand ce morceau finit par se charger : une MEP suivante pourra de nouveau recharger une fois.

export const RELOAD_KEY = 'mimiarte:rechargement-morceau';

// ChunkLoadError (JS, webpack) et « Loading CSS chunk … failed » (mini-css-extract-plugin).
export const isChunkLoadError = (error) =>
  !!error && (error.name === 'ChunkLoadError' || /Loading (CSS )?chunk [^\s]+ failed/i.test(String(error.message ?? '')));

const readGuard = (storage) => {
  try { return JSON.parse(storage.getItem(RELOAD_KEY) || '[]'); } catch { return null; }
};

const writeGuard = (storage, ids) => {
  try {
    if (ids.length) storage.setItem(RELOAD_KEY, JSON.stringify(ids));
    else storage.removeItem(RELOAD_KEY);
    return true;
  } catch {
    return false;
  }
};

const defaultStorage = () => {
  try { return window.sessionStorage; } catch { return null; }
};

// factory : () => import('…') ; id : identifiant stable du morceau (par défaut le texte de la fonction, unique par import).
export const importWithReload = async (factory, {
  id = String(factory),
  storage = defaultStorage(),
  reload = () => window.location.reload(),
} = {}) => {
  try {
    const mod = await factory();
    const ids = storage ? readGuard(storage) : null;
    if (ids?.includes(id)) writeGuard(storage, ids.filter((x) => x !== id));
    return mod;
  } catch (error) {
    if (!isChunkLoadError(error) || !storage) throw error;
    const ids = readGuard(storage);
    // Garde illisible, déjà rechargé pour ce morceau, ou garde impossible à écrire : pas de rechargement (pas de boucle).
    if (ids === null || ids.includes(id) || !writeGuard(storage, [...ids, id])) throw error;
    reload();
    // La page se recharge : ne rien afficher d'ici là (Suspense reste sur son fallback).
    return new Promise(() => {});
  }
};

// Remplaçant de React.lazy : même usage, `lazy(() => import('./Page'))`.
export const lazyWithReload = (factory, options) => lazy(() => importWithReload(factory, options));

export default lazyWithReload;
