import { isTokenPath } from '../../lib/analytics/privatePage';

// PORTE DES ROUTES À JETON (/suivi/:jeton, /avis/:jeton, /desinscription, /commande/paiement-test).
// Une page à jeton vit dans son propre document (navigationGuard.js) : une navigation interne vers elle devient un vrai
// chargement de page. Mais le routeur pourrait afficher la route AVANT le déchargement de l'ancien document, où un
// traceur tiers (Clarity) enregistrerait le prénom ou l'adresse. La porte ne rend RIEN (ni appel API, ni texte) tant
// que l'adresse réelle du document (window.location.pathname) n'est pas la page à jeton.
const TokenRouteGate = ({ children }) => (
  typeof window !== 'undefined' && isTokenPath(window.location.pathname) ? children : null
);

export default TokenRouteGate;
