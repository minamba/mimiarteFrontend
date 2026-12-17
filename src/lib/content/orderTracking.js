// Suivi de commande : frise de 5 étapes validée par le propriétaire, et correspondance avec les statuts.
// Les mêmes règles existent côté serveur (Mimiarte.Domain/Orders/OrderStatuses.cs) ; le serveur envoie aussi
// l'étape et le message, ce fichier sert de secours et à l'affichage.
//
// 1 Commande confirmée        = paiement validé
// 2 Préparation de votre œuvre = envoyée au fabricant (Printumo : PENDING_PAYMENT, UNFULFILLED, PRINTING_SCHEDULED)
// 3 Impression et encadrement  = PRINTING_STARTED, PRINTED
// 4 Expédition                 = IN_TRANSIT, PARTIALLY_FULFILLED ou colis avec suivi
// 5 Livraison                  = DELIVERED
// Hors frise : annulée, remboursée, incident → message dédié (jamais d'erreur brute).

import { tk } from '../i18n/keys';
import { languageOf } from '../i18n/languages';

export const STEPS = [
  { number: 1, key: 'confirmee', label: tk('Commande confirmée'), icon: 'check' },
  { number: 2, key: 'preparation', label: tk('Préparation de votre œuvre'), icon: 'brush' },
  { number: 3, key: 'impression', label: tk('Impression et encadrement'), icon: 'frame' },
  { number: 4, key: 'expedition', label: tk('Expédition'), icon: 'truck' },
  { number: 5, key: 'livraison', label: tk('Livraison'), icon: 'home' },
];

export const STATUS_LABELS = {
  en_attente_paiement: tk('En attente de paiement'),
  confirmee: tk('Confirmée'),
  preparation: tk('En préparation'),
  impression: tk('Impression'),
  expediee: tk('Expédiée'),
  livree: tk('Livrée'),
  annulee: tk('Annulée'),
  incident: tk('En cours de vérification'),
  remboursee: tk('Remboursée'),
};

// Libellé admin (l'équipe voit « Incident » sans détour).
export const ADMIN_STATUS_LABELS = { ...STATUS_LABELS, preparation: 'Préparation', incident: 'Incident' };

const STEP_OF = { confirmee: 1, preparation: 2, impression: 3, expediee: 4, livree: 5 };

// Étape actuelle de la frise (1 à 5), ou null (paiement en attente, statut hors frise).
export const stepOf = (status) => STEP_OF[status] ?? null;

export const isOffTrack = (status) => ['annulee', 'remboursee', 'incident'].includes(status);

// Titre et phrase de l'encart sombre « Votre œuvre » (mêmes textes que le serveur).
export const MESSAGES = {
  en_attente_paiement: { title: tk('Paiement en attente.'), text: tk('Votre commande sera confirmée dès la validation de votre paiement.') },
  confirmee: { title: tk('Merci, votre commande est confirmée.'), text: tk('Nous transmettons votre œuvre à notre atelier d’impression.') },
  preparation: { title: tk('Votre œuvre se prépare.'), text: tk('Notre atelier a reçu votre commande : papier, toile et cadre sont sélectionnés pour votre tableau.') },
  impression: { title: tk('Votre œuvre prend vie.'), text: tk('Votre tableau est en cours d’impression et d’encadrement.') },
  expediee: { title: tk('Votre œuvre est en route.'), text: tk('Votre tableau a quitté l’atelier, soigneusement emballé. Suivez son trajet avec le lien du transporteur.') },
  livree: { title: tk('Votre œuvre est arrivée.'), text: tk('Nous espérons qu’elle trouvera la plus belle place chez vous.') },
  incident: { title: tk('Votre œuvre demande un soin particulier.'), text: tk('Un contrôle de l’atelier retarde légèrement votre commande. Nous nous en occupons et revenons vers vous très vite.') },
  annulee: { title: tk('Commande annulée.'), text: tk('Cette commande a été annulée. Si vous avez été débité, vous serez remboursé sous quelques jours.') },
  remboursee: { title: tk('Commande remboursée.'), text: tk('Le remboursement a été envoyé sur votre moyen de paiement ; il apparaît sous quelques jours selon votre banque.') },
};

export const messageFor = (status) => MESSAGES[status] ?? { title: tk('Votre commande'), text: tk('Nous suivons votre commande avec attention.') };

// État de chaque étape pour l'affichage : « done » (cochée en or), « current » (en gras, « Étape actuelle »),
// « todo » (grisée). Hors frise : les étapes atteintes restent cochées, aucune n'est « actuelle ».
// reachedStep : dernière étape atteinte selon les dates (fourni par le serveur pour les statuts hors frise).
export const stepStates = (status, reachedStep = 0) => {
  const current = stepOf(status);
  return STEPS.map((s) => {
    let state = 'todo';
    if (current != null) {
      if (s.number < current) state = 'done';
      else if (s.number === current) state = current === 5 ? 'done' : 'current';
    } else if (s.number <= (reachedStep ?? 0)) state = 'done';
    return { ...s, state, current: current === s.number };
  });
};

// Vue complète d'une commande pour la carte de suivi (données du serveur + secours locaux).
export const trackingView = (order) => {
  const t = order?.tracking ?? {};
  const status = order?.status;
  return {
    status,
    statusLabel: STATUS_LABELS[status] ?? status,
    offTrack: isOffTrack(status),
    message: t.message ?? messageFor(status),
    steps: stepStates(status, t.reachedStep ?? 0),
    parcel: t.parcel ?? null,
  };
};

// lang (facultatif) : langue d'affichage ('fr' par défaut).
const money = (v, currency = 'EUR', lang = 'fr') => (v == null ? '' : new Intl.NumberFormat(languageOf(lang).locale, {
  style: 'currency', currency, minimumFractionDigits: v % 1 ? 2 : 0,
}).format(v));
export const formatMoney = money;

export const formatOrderDate = (iso, lang = 'fr') => (iso
  ? new Intl.DateTimeFormat(languageOf(lang).locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
  : '');
