import { joinPhone, splitPhone, DIAL_CODES } from '../../lib/content/residenceCountries';

test('téléphone : indicatif + numéro, sans le 0 initial (sauf Italie)', () => {
  expect(joinPhone('+33', '06 12 34 56 78')).toBe('+33 6 12 34 56 78');
  expect(joinPhone('+39', '06 1234 5678')).toBe('+39 06 1234 5678');
  expect(joinPhone('+32', '')).toBe('');
  expect(joinPhone('+33', '+44 20 7946 0958')).toBe('+44 20 7946 0958');
});

test('téléphone enregistré : indicatif reconnu, ou indicatif du pays pour un ancien numéro national', () => {
  expect(splitPhone('+33 6 12 34 56 78', '+33')).toEqual({ dial: '+33', national: '6 12 34 56 78' });
  expect(splitPhone('+352 621 123 456', '+33')).toEqual({ dial: '+352', national: '621 123 456' });
  expect(splitPhone('06 12 34 56 78', '+32')).toEqual({ dial: '+32', national: '06 12 34 56 78' });
  expect(splitPhone('+81 3 1234 5678', '+33')).toEqual({ dial: '+81', national: '3 1234 5678' });
});

test('un seul +1 pour les pays qui le partagent, et la Chine est dans la liste', () => {
  expect(DIAL_CODES.filter((d) => d.dial === '+1')).toHaveLength(1);
  expect(DIAL_CODES.find((d) => d.dial === '+1').label).toBe('+1 (États-Unis, Canada, Caraïbes)');
  expect(DIAL_CODES.find((d) => d.dial === '+86').label).toBe('+86 (Chine)');
});
