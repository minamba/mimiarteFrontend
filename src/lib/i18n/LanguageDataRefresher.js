import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useLang } from './I18nProvider';
import { fetchCollections } from '../actions/collectionActions';
import { fetchArtworks } from '../actions/artworkActions';

// Changement de langue : les œuvres et collections déjà chargées sont relues dans la nouvelle langue
// (l'Api renvoie leurs textes traduits d'après l'en-tête Accept-Language).
const LanguageDataRefresher = () => {
  const lang = useLang();
  const dispatch = useDispatch();
  const previous = useRef(lang);
  useEffect(() => {
    if (previous.current === lang) return;
    previous.current = lang;
    dispatch(fetchCollections());
    dispatch(fetchArtworks(true));
  }, [lang, dispatch]);
  return null;
};

export default LanguageDataRefresher;
