// POLITIQUE DE RÉFÉRENT des pages à jeton (/suivi/<jeton>, /avis/<jeton>, /desinscription?…, /commande/paiement-test) :
// sans elle, le navigateur (strict-origin-when-cross-origin) donne l'adresse COMPLÈTE de la page, jeton compris, comme
// document.referrer à toute page du site ouverte depuis elle (nouvel onglet, lien). « no-referrer » : plus rien.
// À la sortie, la politique par défaut du navigateur est remise AVANT de retirer la balise : retirer une
// <meta name="referrer"> ne rétablit pas la politique précédente (spécification HTML), en changer le contenu, si.

export const NO_REFERRER = 'no-referrer';
export const DEFAULT_REFERRER = 'strict-origin-when-cross-origin';
const MARK = 'mimiartePagePrivee';

/** Pose <meta name="referrer" content="no-referrer"> ; retourne la fonction qui la retire (politique par défaut remise). */
export const applyNoReferrer = () => {
  if (typeof document === 'undefined') return () => {};
  const meta = document.createElement('meta');
  meta.name = 'referrer';
  meta.content = NO_REFERRER;
  meta.dataset[MARK] = '1';
  document.head.appendChild(meta);
  return () => {
    meta.content = DEFAULT_REFERRER;
    meta.remove();
  };
};
