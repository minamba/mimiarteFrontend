import { useEffect, useState } from 'react';
import { getArtworkBySlug } from '../api/artworkApi';
import { useLang } from '../i18n/I18nProvider';

// Une seule œuvre par son slug (GET /api/artworks/slug/{slug}, tâche 20261223-1240) : la fiche s'affiche sans attendre
// le catalogue entier. skip = l'œuvre est déjà dans le catalogue chargé (navigation depuis une grille) : aucun appel.
// Renvoie { item, done } : done = réponse reçue (œuvre, 404 ou erreur réseau ; la fiche retombe alors sur le catalogue).
// Un brouillon (réponse à un administrateur) est ignoré : la fiche publique ne montrait déjà que les œuvres en ligne.
// Relu à chaque changement de langue (textes traduits par l'Api d'après Accept-Language).
export default function useArtworkBySlug(slug, skip = false) {
  const lang = useLang();
  const key = `${lang}:${slug}`;
  const [state, setState] = useState({ key: null, item: null, done: false });

  useEffect(() => {
    if (!slug || skip) return undefined;
    let alive = true;
    setState({ key, item: null, done: false });
    getArtworkBySlug(slug)
      .then(({ data }) => alive && setState({ key, item: data && data.isPublished !== false ? data : null, done: true }))
      .catch(() => alive && setState({ key, item: null, done: true }));
    return () => { alive = false; };
  }, [key, slug, skip]);

  return state.key === key ? state : { key, item: null, done: Boolean(skip) };
}
