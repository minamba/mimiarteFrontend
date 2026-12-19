import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// Préfixe de langue des adresses (/en, /de…) : changer seulement de langue garde la position dans la page.
const LANG_PREFIX = /^\/(en|de|es|it|ar|zh)(?=\/|$)/;
export const withoutLang = (pathname) => pathname.replace(LANG_PREFIX, '') || '/';

// Faut-il remonter en haut ? Oui pour toute NOUVELLE page (lien, bouton, redirection) ; non pour « Retour / Avancer »
// du navigateur (POP : le visiteur retrouve sa position), pour un lien vers une ancre (#section, gérée par la page)
// et pour un simple changement de langue ou de paramètres (?…) sur la même page.
export const shouldScrollTop = ({ previous, pathname, hash, navigationType }) =>
  navigationType !== 'POP' && !hash && previous != null && withoutLang(previous) !== withoutLang(pathname);

// Chaque nouvelle page s'ouvre EN HAUT (sinon la position de la page précédente est gardée : on arrivait sur une
// collection au milieu des œuvres).
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef(null);
  useLayoutEffect(() => {
    if (shouldScrollTop({ previous: previous.current, pathname, hash, navigationType })) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    previous.current = pathname;
  }, [pathname, hash, navigationType]);
  return null;
};

export default ScrollToTop;
