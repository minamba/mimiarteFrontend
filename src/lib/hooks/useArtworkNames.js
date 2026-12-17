import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchArtworks } from '../actions/artworkActions';

const NONE = [];

// Titre et collection d'une œuvre DANS LA LANGUE COURANTE, d'après son adresse (slug).
// Le panier et les commandes gardent le titre français du moment de l'achat : on affiche plutôt celui du catalogue,
// relu à chaque changement de langue ; à défaut (œuvre retirée), le texte enregistré.
export default function useArtworkNames() {
  const dispatch = useDispatch();
  const store = useSelector((s) => s.artwork);
  const items = store?.items ?? NONE;
  const ready = !store || store.loaded || store.loading;
  useEffect(() => { if (!ready) dispatch(fetchArtworks()); }, [ready, dispatch]);
  return useCallback((slug, fallback = {}) => {
    const a = slug ? items.find((x) => x.slug === slug) : null;
    return { title: a?.title || fallback.title, collection: a?.collectionName || fallback.collection };
  }, [items]);
}
