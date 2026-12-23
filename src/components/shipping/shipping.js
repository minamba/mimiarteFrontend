import { tk } from '../../lib/i18n/keys';

// Livraison internationale : miroir d'affichage de ShippingRules (serveur), qui reste seul juge des frais facturés.
// zones : liste reçue du serveur (quote.shippingZones ou GET api/checkout/shipping), montants en euros.

export const DUTIES_TEXT = tk('Droits de douane et taxes locales éventuels à la charge du destinataire.');

// Refus du serveur (ShippingRateQuote.MonacoCanvasRefusal) : Printumo ne livre pas la toile à Monaco.
export const MONACO_CANVAS_TEXT = tk('Nous ne livrons pas les toiles à Monaco : choisissez un tirage sur papier ou une autre adresse de livraison.');

// Paliers de livraison (libellés du serveur, ShippingTiers.Label), traduits à l'affichage.
export const TIER_LABELS = [
  tk('Toile S (≤ 50 cm)'), tk('Toile M (≤ 80 cm)'), tk('Toile L (> 80 cm)'), tk('Papier roulé'),
  tk('Papier encadré T1 (≤ 40 cm)'), tk('Papier encadré T2 (≤ 60 cm)'), tk('Papier encadré T3 (≤ 90 cm)'), tk('Papier encadré T4 (> 90 cm)'),
  tk('Tous formats'),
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

// Délai « 3 à 7 jours ouvrés » (t : traduction).
export const delayText = (zone, t = (x, v) => x.replace('{min}', v.min).replace('{max}', v.max)) =>
  (zone ? t('{min} à {max} jours ouvrés', { min: zone.minDays, max: zone.maxDays }) : '');
