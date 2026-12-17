import { labelOf, rangeOf, shift } from './calendarPeriods';

test('bornes : jour, semaine (lundi → dimanche), mois, année', () => {
  expect(rangeOf('jour', '2026-12-17')).toEqual({ from: '2026-12-17', to: '2026-12-17' });
  expect(rangeOf('semaine', '2026-12-17')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  expect(rangeOf('semaine', '2026-12-14')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  expect(rangeOf('semaine', '2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  expect(rangeOf('mois', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  expect(rangeOf('annee', '2026-07-01')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
});

test('navigation : période précédente et suivante', () => {
  expect(shift('jour', '2026-01-01', -1)).toBe('2025-12-31');
  expect(shift('semaine', '2026-12-17', 1)).toBe('2026-12-24');
  expect(shift('mois', '2026-03-31', -1)).toBe('2026-02-01');   // pas de « 31 février »
  expect(shift('annee', '2026-12-17', -1)).toBe('2025-12-17');
});

test('libellés', () => {
  expect(labelOf('jour', '2026-12-17')).toBe('Jeudi 17 décembre 2026');
  expect(labelOf('mois', '2026-12-17')).toBe('Décembre 2026');
  expect(labelOf('annee', '2026-12-17')).toBe('2026');
  expect(labelOf('semaine', '2026-12-17')).toMatch(/^Du 14 au 20 déc\.? 2026$/);
});
