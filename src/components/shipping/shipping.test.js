import {
  COUNTRY_NOT_SERVED_TEXT, FORMAT_NOT_DELIVERABLE_TEXT, MONACO_CANVAS_TEXT, delayText, shippingErrorText, shippingFee, zoneFor,
} from './shipping';
import { validateAddress } from '../addresses/addressRules';

const ZONES = [
  { code: 'FR', countries: ['FR'], firstItem: 0, additionalItem: 0, free: true, minDays: 3, maxDays: 7, dutiesNotice: false },
  { code: 'UE', countries: ['BE', 'DE', 'AT'], firstItem: 0, additionalItem: 0, free: true, minDays: 3, maxDays: 7, dutiesNotice: false },
  { code: 'EUROPE-HORS-UE', countries: ['CH', 'GB'], firstItem: 15, additionalItem: 5, free: false, minDays: 4, maxDays: 8, dutiesNotice: true },
  { code: 'AMERIQUE-DU-NORD', countries: ['US', 'CA'], firstItem: 25, additionalItem: 10, free: false, minDays: 4, maxDays: 10, dutiesNotice: true },
];

test('frais par zone, miroir du serveur', () => {
  expect(shippingFee(ZONES, 'FR', 2)).toBe(0);
  expect(shippingFee(ZONES, 'de', 1)).toBe(0);
  expect(shippingFee(ZONES, 'CH', 3)).toBe(25);
  expect(shippingFee(ZONES, 'US', 0)).toBe(25);
  expect(shippingFee(ZONES, 'JP', 1)).toBeNull();
  expect(shippingFee(undefined, 'FR', 1)).toBeNull();
});

test('zone, délai et mention douane', () => {
  expect(zoneFor(ZONES, 'CA').dutiesNotice).toBe(true);
  expect(zoneFor(ZONES, 'BE').dutiesNotice).toBe(false);
  expect(zoneFor(ZONES, '')).toBeNull();
  expect(delayText(zoneFor(ZONES, 'US'))).toBe('4 à 10 jours ouvrés');
});

const address = (country, postalCode) => ({ lastName: 'Essai', line1: '1 rue', postalCode, city: 'Ville', country });

test.each([
  ['FR', '75001', null],
  ['FR', '7500', 'Code postal invalide (5 chiffres en France).'],
  ['CH', '8001', null],
  ['CH', '80010', 'Code postal invalide pour ce pays.'],
  ['GB', 'sw1a 1aa', null],
  ['US', '10001-1234', null],
  ['US', '1000', 'Code postal invalide pour ce pays.'],
  ['CA', 'H2X 1Y4', null],
  ['AT', '1010', null],
  ['CZ', '110 00', null],
])('code postal %s %s', (country, postal, expected) => {
  expect(validateAddress(address(country, postal))).toBe(expected);
});

// B010 (24/12/2026) : message de refus choisi à partir du motif du serveur, donc traduit (jamais le texte français brut).
test('message de refus du devis : selon le motif, traduisible, jamais le texte du serveur', () => {
  expect(shippingErrorText(null)).toBeNull();
  expect(shippingErrorText({ shippingAvailable: true })).toBeNull();
  expect(shippingErrorText({ shippingAvailable: false, shippingErrorCode: 'pays-non-livre', shippingError: 'Nous ne livrons pas encore ce pays (MT).' }))
    .toBe(COUNTRY_NOT_SERVED_TEXT);
  expect(shippingErrorText({ shippingAvailable: false, shippingErrorCode: 'format-non-livrable', shippingError: 'Ce format (Toile 40 × 30 cm) n\'est pas livrable vers ce pays (IS).' }))
    .toBe(FORMAT_NOT_DELIVERABLE_TEXT);
  expect(shippingErrorText({ shippingAvailable: false, shippingErrorCode: 'toile-monaco' })).toBe(MONACO_CANVAS_TEXT);
  expect(shippingErrorText({ shippingAvailable: false, shippingError: MONACO_CANVAS_TEXT })).toBe(MONACO_CANVAS_TEXT);   // ancien serveur
  expect(shippingErrorText({ shippingAvailable: false, shippingErrorCode: 'inconnu', shippingError: 'texte libre' })).toBe(COUNTRY_NOT_SERVED_TEXT);
});

// Lot « livraison monde » (24/12/2026) : Malte et les nouveaux pays au formulaire, codes postaux miroir du serveur.
test('adresses : Malte et nouveaux pays, code postal au format du pays', () => {
  const base = { lastName: 'Test', line1: '1 rue', city: 'Ville' };
  expect(validateAddress({ ...base, country: 'MT', postalCode: 'VLT 1117' })).toBeNull();
  expect(validateAddress({ ...base, country: 'MT', postalCode: '1117' })).toBe('Code postal invalide pour ce pays.');
  expect(validateAddress({ ...base, country: 'SG', postalCode: '018956' })).toBeNull();
  expect(validateAddress({ ...base, country: 'LI', postalCode: '8001' })).toBe('Code postal invalide pour ce pays.');
  expect(validateAddress({ ...base, country: 'AE', postalCode: '00000' })).toBeNull();
});
