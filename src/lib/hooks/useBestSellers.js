import { useEffect, useState } from 'react';
import { getBestSellers } from '../api/artworkApi';

// Classement des ventes (GET /api/artworks/best-sellers : { ranked, artworkIds, periodDays }), lu une fois et partagé
// entre le menu, le pied de page et les pages Best-sellers / Coups de cœur. Gardé 10 minutes (le serveur le met
// lui-même en cache 10 minutes). undefined : en cours ; null : indisponible (on se comporte comme sans ventes).
const TTL = 10 * 60 * 1000;
let cache = null;   // { at, promise, data }

const load = () => {
  if (cache && Date.now() - cache.at < TTL) return cache.promise;
  const entry = { at: Date.now(), data: undefined };
  entry.promise = getBestSellers()
    .then(({ data }) => { entry.data = data ?? null; return entry.data; })
    .catch(() => { entry.data = null; return null; });
  cache = entry;
  return entry.promise;
};
export const resetBestSellers = () => { cache = null; };

export default function useBestSellers() {
  const [ranking, setRanking] = useState(() => (cache && Date.now() - cache.at < TTL ? cache.data : undefined));
  useEffect(() => {
    let alive = true;
    load().then((data) => alive && setRanking(data));
    return () => { alive = false; };
  }, []);
  return ranking;
}

// Y a-t-il de vraies ventes à montrer ? (Le menu affiche alors « Best-sellers », sinon « Coups de cœur ».)
export const hasSales = (ranking) => Boolean(ranking?.ranked && ranking.artworkIds?.length);
