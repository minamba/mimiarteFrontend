// Devis refusés 503 PRIX_INDISPONIBLES (grille de prix illisible), partagés entre useCartQuote et les pages Panier et Commande.
// État à part (R075) : les lignes de Min's qui appellent useCartQuote restent telles quelles, les pages lisent ce crochet à côté.
// Chaque devis affiché a sa propre entrée : un devis réussi n'efface pas le refus d'un autre.
import { useSyncExternalStore } from 'react';

const refuses = new Set();
const abonnes = new Set();

/** Note le résultat d'un devis (devis : identité de l'appel, un objet par crochet useCartQuote). */
export const signalerDevis = (devis, refuse) => {
  if (refuses.has(devis) === refuse) return;
  if (refuse) refuses.add(devis); else refuses.delete(devis);
  abonnes.forEach((prevenir) => prevenir());
};

const abonner = (prevenir) => { abonnes.add(prevenir); return () => { abonnes.delete(prevenir); }; };
const lire = () => refuses.size > 0;

/** Vrai tant qu'un devis affiché est refusé faute de prix. */
export const useDevisIndisponible = () => useSyncExternalStore(abonner, lire);
