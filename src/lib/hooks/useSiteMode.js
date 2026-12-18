import { useEffect, useState } from 'react';
import { getSiteMode } from '../api/siteModeApi';
import { getLang, translate } from '../i18n/I18nProvider';
import { formatDateIn } from '../i18n/format';
import { tk } from '../i18n/keys';

// Mode du site (ouvert, maintenance, vacances, avant-première), lu une fois et partagé par toute l'application.
// Relu toutes les 2 minutes : un changement fait dans l'admin arrive vite chez les visiteurs déjà sur le site.
// En cas d'erreur réseau, le site reste ouvert (on ne bloque jamais un visiteur par erreur ; le serveur refuse
// de toute façon un paiement quand l'achat est fermé).
export const OPEN = { mode: 'ouvert', message: null, reopenAt: null, canBuy: true };
const REFRESH = 2 * 60 * 1000;

let current = null;
let loadedAt = 0;
let pending = null;
const listeners = new Set();

const publish = (value) => { current = value; listeners.forEach((l) => l(value)); };

export const refreshSiteMode = () => {
  if (!pending) {
    pending = getSiteMode()
      .then(({ data }) => publish({ ...OPEN, ...data }))
      .catch(() => publish(current ?? OPEN))
      .finally(() => { loadedAt = Date.now(); pending = null; });
  }
  return pending;
};

// L'admin vient de changer le mode : tout le site se met à jour sans attendre.
export const setSiteMode = (value) => { loadedAt = Date.now(); publish({ ...OPEN, ...value }); };

export default function useSiteMode() {
  const [state, setState] = useState(current);
  useEffect(() => {
    listeners.add(setState);
    if (!current || Date.now() - loadedAt > REFRESH) refreshSiteMode();
    const timer = setInterval(refreshSiteMode, REFRESH);
    return () => { listeners.delete(setState); clearInterval(timer); };
  }, []);
  return { ...(state ?? OPEN), loading: !state };
}

// Maintenance (règle de Min's, 18/12/2026) : seuls les admins voient le site ; le PANIER reste utilisable
// (« Ajouter au panier » actif) mais le PAIEMENT est bloqué, ici et surtout par le serveur (409 PAIEMENT_MAINTENANCE).
export const PAYMENT_MAINTENANCE = 'PAIEMENT_MAINTENANCE';
export const PAYMENT_MAINTENANCE_TEXT = tk('Paiement indisponible pendant la maintenance du site. Votre panier est conservé : revenez très bientôt.');
export const isMaintenance = (site) => site?.mode === 'maintenance';
// Ajout au panier : permis quand on peut acheter, et TOUJOURS en maintenance (jamais grisé à cause d'elle).
export const canAddToCart = (site) => Boolean(site?.canBuy) || isMaintenance(site);

// Textes par défaut de chaque mode (le message saisi dans l'admin les remplace).
// Marqués tk() : traduits à l'affichage avec t(texte).
export const MODE_TEXTS = {
  ouvert: { label: tk('Boutique ouverte'), short: tk('Ouvert'), banner: null,
    hint: tk('Tout fonctionne : visite, exposition et commandes.') },
  maintenance: { label: tk('Maintenance'), short: tk('Maintenance'), banner: tk('Le site est en maintenance. Nous revenons très vite.'),
    hint: tk('Le public voit une page « Bientôt de retour ». Vous (équipe connectée) voyez le site normalement.') },
  vacances: { label: tk('Vacances'), short: tk('Vacances'), banner: tk('La galerie est en pause : les commandes reprendront bientôt.'),
    hint: tk('Le site reste visible, les commandes sont suspendues avec un bandeau d’information.') },
  'avant-premiere': { label: tk('Avant-première'), short: tk('Avant-première'), banner: tk('Avant-première : découvrez la galerie, les ventes ouvrent très bientôt.'),
    hint: tk('Pour un lancement : le site est visible, les achats ne sont pas encore ouverts.') },
};

// Date de réouverture, dans la langue courante du visiteur.
export const reopenText = (iso) => (iso
  ? translate(tk('Réouverture le {date}.'), { date: formatDateIn(getLang(), iso, { weekday: 'long', day: 'numeric', month: 'long' }) })
  : null);
