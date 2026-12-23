import { tk } from '../../lib/i18n/keys';

// Livraison internationale : miroir d'affichage de ShippingRules (serveur), qui reste seul juge des frais facturés.
// zones : liste reçue du serveur (quote.shippingZones ou GET api/checkout/shipping), montants en euros.

export const DUTIES_TEXT = tk('Droits de douane et taxes locales éventuels à la charge du destinataire.');

// Refus du serveur (ShippingRateQuote.MonacoCanvasRefusal) : Printumo ne livre pas la toile à Monaco.
export const MONACO_CANVAS_TEXT = tk('Nous ne livrons pas les toiles à Monaco : choisissez un tirage sur papier ou une autre adresse de livraison.');

// Familles de tarifs (libellés du serveur, ShippingTiers.FamilyLabel), traduites à l'affichage. Depuis la correction
// d'Omar (23/12/2026), le serveur a un tarif PAR TAILLE vendue ; la grille publique montre « de … à … » par famille.
export const TIER_LABELS = [
  tk('Toile'), tk('Toile encadrée'), tk('Papier roulé'), tk('Papier encadré'), tk('Tous formats'),
  tk('de {min} à {max}'), tk('Détail par format'),
];

export const zoneFor = (zones, country) => {
  const cc = (country ?? '').trim().toUpperCase();
  return cc ? (zones ?? []).find((z) => z.countries?.includes(cc)) ?? null : null;
};

// Frais d'une commande de `items` exemplaires vers `country` (null : pays non livré ou zones inconnues).
export const shippingFee = (zones, country, items) => {
  const zone = zoneFor(zones, country);
  if (!zone) return null;
  const n = Math.max(1, items || 0);
  return Math.round((zone.firstItem + zone.additionalItem * (n - 1)) * 100) / 100;
};

// Délai « 3 à 8 jours ouvrés » (t : traduction).
export const delayText = (zone, t = (x, v) => x.replace('{min}', v.min).replace('{max}', v.max)) =>
  (zone ? t('{min} à {max} jours ouvrés', { min: zone.minDays, max: zone.maxDays }) : '');
