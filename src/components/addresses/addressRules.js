import { COUNTRIES, countryName } from '../account/countries';
import { tk } from '../../lib/i18n/keys';

// Règles d'une adresse, miroir de AddressRules côté serveur (qui reste seul juge) :
// nom, ligne 1, code postal, ville et pays obligatoires ; code postal à 5 chiffres en France.

export const EMPTY_ADDRESS = {
  label: '', firstName: '', lastName: '', company: '', line1: '', line2: '', postalCode: '', city: '', country: 'FR', phone: '',
};

const KNOWN = new Set(COUNTRIES.map(([code]) => code));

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
