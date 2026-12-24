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

// Refus du devis (B010, 24/12/2026) : le serveur donne un motif stable (shippingErrorCode, ShippingErrorCodes côté
// serveur) ; le message est choisi ICI pour être traduit dans la langue du client. Le texte français du serveur
// (shippingError) n'est jamais affiché tel quel.
export const COUNTRY_NOT_SERVED_TEXT = tk('Nous ne livrons pas encore dans ce pays.');
export const FORMAT_NOT_DELIVERABLE_TEXT = tk('Ce format n’est pas livrable dans ce pays : choisissez un autre support ou une autre adresse de livraison.');

const ERROR_TEXTS = {
  'pays-non-livre': COUNTRY_NOT_SERVED_TEXT,
  'format-non-livrable': FORMAT_NOT_DELIVERABLE_TEXT,
  'toile-monaco': MONACO_CANVAS_TEXT,
};

// Clé du message à afficher (à passer à t()) pour un devis refusé ; null si la livraison est possible.
// Ancien serveur sans code : on reconnaît encore le texte de Monaco, sinon le message général.
export const shippingErrorText = (quote) => {
  if (!quote || quote.shippingAvailable !== false) return null;
  const byCode = ERROR_TEXTS[quote.shippingErrorCode];
  if (byCode) return byCode;
  return quote.shippingError === MONACO_CANVAS_TEXT ? MONACO_CANVAS_TEXT : COUNTRY_NOT_SERVED_TEXT;
};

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
