import { useEffect, useState } from 'react';
import { getArtworkOffer } from '../api/artworkApi';
import { getErrorMessage } from '../api/errors';
import { useLang } from '../i18n/I18nProvider';

// Offres déjà lues, gardées 20 s seulement : l'exposition affiche la même offre à plusieurs endroits au même moment
// sans la recharger, mais un prix modifié dans l'admin apparaît tout de suite. Vidé à chaque modification d'œuvre.
const cache = new Map();
const TTL = 20 * 1000;
export const invalidateOffers = () => cache.clear();
// Clé = langue + œuvre : les libellés renvoyés par l'Api dépendent de la langue du visiteur.
const load = (slug, lang) => {
  const key = `${lang}:${slug}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getArtworkOffer(slug).then(({ data }) => data);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
};

// Offre d'une œuvre (supports, formats, cadres, passe-partout et prix), relue à chaque changement d'œuvre ou de langue.
export default function useArtworkOffer(slug) {
  const lang = useLang();
  const [state, setState] = useState({ offer: null, loading: true, error: null });

  useEffect(() => {
    if (!slug) return undefined;
    let alive = true;
    setState({ offer: null, loading: true, error: null });
    load(slug, lang)
      .then((offer) => alive && setState({ offer, loading: false, error: null }))
      .catch((error) => alive && setState({ offer: null, loading: false, error: getErrorMessage(error) }));
    return () => { alive = false; };
  }, [slug, lang]);

  return state;
}
