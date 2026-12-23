import { tk } from '../../lib/i18n/keys';

// Livraison internationale : miroir d'affichage de ShippingRules (serveur), qui reste seul juge des frais facturés.
// zones : liste reçue du serveur (quote.shippingZones ou GET api/checkout/shipping), montants en euros.

export const DUTIES_TEXT = tk('Droits de douane et taxes locales éventuels à la charge du destinataire.');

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
