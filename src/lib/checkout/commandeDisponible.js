// Commande indisponible (Min's, Telegram 24/12/2026 12:43 : ne pas laisser le client aller jusqu'au paiement pour lui dire
// que c'est refusé). Fonctions PURES, sans appel réseau, testées par banc/front/banc.mjs et par Jest.
// - L'offre publique de la fiche œuvre porte `orderAvailable` (false seulement si ni la grille de prix ni sa copie en mémoire
//   ne sont lisibles côté serveur). Champ absent (ancienne API) = commande disponible : rien ne change.
// - Le devis du panier répond 503 { code: 'PRIX_INDISPONIBLES' } dans le même cas (dernier filet, jamais un autre prix).

export const MESSAGE_COMMANDE_INDISPONIBLE = 'Commande momentanément indisponible, réessayez dans quelques minutes.';
export const CODE_PRIX_INDISPONIBLES = 'PRIX_INDISPONIBLES';

/** Vrai si l'offre de la fiche dit explicitement que la commande est indisponible. */
export function commandeIndisponible(offer) {
  return !!offer && offer.orderAvailable === false;
}

/** Vrai si une erreur axios (ou une réponse fetch déjà lue) est le refus « prix indisponibles » du serveur (503). */
export function prixIndisponibles(error) {
  const r = error && (error.response || error);
  return !!r && r.status === 503 && !!r.data && r.data.code === CODE_PRIX_INDISPONIBLES;
}
