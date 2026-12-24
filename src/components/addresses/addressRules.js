import { COUNTRIES, countryName } from '../account/countries';
import { tk } from '../../lib/i18n/keys';

// Règles d'une adresse, miroir de AddressRules côté serveur (qui reste seul juge) :
// nom, ligne 1, code postal, ville et pays obligatoires ; code postal à 5 chiffres en France.

export const EMPTY_ADDRESS = {
  label: '', firstName: '', lastName: '', company: '', line1: '', line2: '', postalCode: '', city: '', country: 'FR', phone: '',
};

const KNOWN = new Set(COUNTRIES.map(([code]) => code));

// Format du code postal des pays livrés (miroir de AddressRules.CheckPostalCode côté serveur).
const POSTAL_FORMATS = {
  MC: /^980\d{2}$/, DE: /^\d{5}$/, ES: /^\d{5}$/, IT: /^\d{5}$/, FI: /^\d{5}$/, EE: /^\d{5}$/, HR: /^\d{5}$/,
  BE: /^\d{4}$/, LU: /^(L-?)?\d{4}$/, AT: /^\d{4}$/, CH: /^\d{4}$/, DK: /^\d{4}$/, NO: /^\d{4}$/, BG: /^\d{4}$/,
  CY: /^\d{4}$/, HU: /^\d{4}$/, SI: /^\d{4}$/, AU: /^\d{4}$/, NL: /^\d{4} ?[A-Z]{2}$/, PL: /^\d{2}-?\d{3}$/,
  PT: /^\d{4}-?\d{3}$/, SE: /^\d{3} ?\d{2}$/, CZ: /^\d{3} ?\d{2}$/, SK: /^\d{3} ?\d{2}$/, GR: /^\d{3} ?\d{2}$/,
  RO: /^\d{6}$/, LT: /^(LT-?)?\d{5}$/, LV: /^(LV-?)?\d{4}$/, IE: /^[A-Z]\d[0-9W] ?[A-Z0-9]{4}$/,
  GB: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/, US: /^\d{5}(-\d{4})?$/, CA: /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/,
  // Lot « livraison monde » (24/12/2026), miroir de CustomerAddress.cs (AE, HK, QA : pas de code postal, règle générale).
  MT: /^[A-Z]{3} ?\d{4}$/,
  AD: /^(AD)?\d{3}$/,
  GI: /^GX11 ?1AA$/,
  IM: /^IM\d{1,2} ?\d[A-Z]{2}$/,
  IS: /^\d{3}$/,
  LI: /^94(8[5-9]|9[0-8])$/,
  ME: /^\d{5}$/,
  SM: /^4789\d$/,
  NZ: /^\d{4}$/,
  TR: /^\d{5}$/,
  IL: /^\d{7}$/,
  KR: /^\d{5}$/,
  MY: /^\d{5}$/,
  SG: /^\d{6}$/,
  TH: /^\d{5}$/,
  SA: /^\d{5}(-?\d{4})?$/,
  KW: /^\d{5}$/,
  OM: /^\d{3}$/,
  BH: /^\d{3,4}$/,
};

// Adresse reçue de l'API → valeurs du formulaire (jamais de null dans un champ contrôlé).
export const toForm = (a) => Object.keys(EMPTY_ADDRESS).reduce(
  (acc, k) => ({ ...acc, [k]: a?.[k] ?? EMPTY_ADDRESS[k] }),
  {},
);

// Valeurs du formulaire → corps de requête (espaces retirés, champs vides envoyés à null).
export const toPayload = (form) => Object.fromEntries(
  Object.keys(EMPTY_ADDRESS).map((k) => {
    const v = (form[k] ?? '').trim();
    return [k, v === '' ? null : v];
  }),
);

// Premier problème trouvé, ou null. Message en français marqué tk() : l'afficher avec t(message).
// requireName : faux au paiement, où le nom vient des coordonnées s'il n'est pas saisi.
export const validateAddress = (form, { requireName = true } = {}) => {
  const v = (k) => (form[k] ?? '').trim();
  if (v('label').length > 40) return tk('Le libellé est trop long (40 caractères au plus).');
  if (requireName && !v('lastName')) return tk('Indiquez le nom du destinataire.');
  if (!v('line1')) return tk('Indiquez l’adresse (numéro et rue).');
  if (!v('postalCode')) return tk('Indiquez le code postal.');
  if (!/^[A-Za-z0-9 -]{2,20}$/.test(v('postalCode'))) return tk('Le code postal n’est pas valide.');
  if (!v('city')) return tk('Indiquez la ville.');
  if (!v('country')) return tk('Choisissez le pays.');
  if (!KNOWN.has(v('country').toUpperCase())) return tk('Ce pays n’est pas proposé.');
  if (v('country').toUpperCase() === 'FR' && !/^\d{5}$/.test(v('postalCode'))) return tk('Code postal invalide (5 chiffres en France).');
  const format = POSTAL_FORMATS[v('country').toUpperCase()];
  if (format && !format.test(v('postalCode').toUpperCase())) return tk('Code postal invalide pour ce pays.');
  if (v('phone') && !/^\+?[0-9 ().-]{6,30}$/.test(v('phone'))) return tk('Le numéro de téléphone n’est pas valide.');
  return null;
};

// Téléphone de la commande (obligatoire, pour le livreur) : chiffres, espaces, points, tirets, parenthèses et un « + »
// initial ; 9 à 15 chiffres. Mêmes règles que le serveur (CheckoutService.IsValidPhone).
export const isValidPhone = (value) => {
  const p = (value ?? '').trim();
  if (!p || p.length > 30 || !/^\+?[0-9 ().-]+$/.test(p)) return false;
  const digits = p.replace(/\D/g, '').length;
  return digits >= 9 && digits <= 15;
};

export const addressName =(a) => [a?.firstName, a?.lastName].filter(Boolean).join(' ');

// Résumé sur une ligne (options d'une liste de choix, confirmations) : « Maison — Camille Essai, 12 rue des Arts, 75011 Paris, France ».
// t (facultatif) : traduction du nom du pays.
export const oneLine = (a, t) => {
  if (!a) return '';
  const parts = [addressName(a), a.company, a.line1, a.line2, `${a.postalCode ?? ''} ${a.city ?? ''}`.trim(), countryName(a.country, t)]
    .filter(Boolean);
  return (a.label ? `${a.label} — ` : '') + parts.join(', ');
};

// Une adresse hors des pays de livraison reste enregistrable, mais le paiement la refuse.
export const isShippable = (a, shippingCountries) => !shippingCountries?.length || shippingCountries.includes(a?.country);
