import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isTokenPath } from '../../lib/analytics/pixel';
import { applyNoReferrer } from '../../lib/analytics/referrerPolicy';

// Sur une page dont l'adresse porte un jeton personnel : <meta name="referrer" content="no-referrer"> posée dès
// l'entrée de la route (avant l'affichage), retirée en la quittant. Aucun en-tête du serveur n'est nécessaire.
const TokenPageReferrerPolicy = () => {
  const { pathname } = useLocation();
  const privatePage = isTokenPath(pathname);
  useLayoutEffect(() => (privatePage ? applyNoReferrer() : undefined), [privatePage]);
  return null;
};

export default TokenPageReferrerPolicy;
