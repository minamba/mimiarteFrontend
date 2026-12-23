import { checkFile, offerBody, toUtc } from './PromotionsPage';
import { permissionForPath } from '../users/permissions';
import { menu } from '../AdminLayout';

const file = (name, type, size) => ({ name, type, size });

test('poids et types refusés avant l’envoi (le serveur recontrôle)', () => {
  expect(checkFile(file('a.webp', 'image/webp', 600 * 1024), false)).toBeNull();
  expect(checkFile(file('a.webp', 'image/webp', 600 * 1024 + 1), false)).toMatch(/600 Ko au plus/);
  expect(checkFile(file('v.mp4', 'video/mp4', 4 * 1024 * 1024 + 1), true)).toMatch(/4 Mo au plus/);
  expect(checkFile(file('v.mp4', 'video/mp4', 1000), false)).toMatch(/image/);
  expect(checkFile(file('a.svg', 'image/svg+xml', 1000), false)).toMatch(/image JPEG/);
});

test('offre envoyée : virgule décimale, pas de cible pour tout le site, compte à rebours sans fin refusé', () => {
  const body = offerBody({ name: 'Hiver', mention: 'Offre d’hiver', kind: 'percent', value: '12,5', target: 'site', targetKeys: ['3'],
    startsAt: '', endsAt: '', enabled: true, showCountdown: true });
  expect(body.value).toBe(12.5);
  expect(body.targetKeys).toEqual([]);
  expect(body.showCountdown).toBe(false);
  expect(body.startsAtUtc).toBeNull();
  expect(toUtc('2026-12-24T10:00')).toMatch(/^2026-12-24T\d\d:00:00\.000Z$/);
});

test('section Promotions : droit « promotions » et entrée du menu', () => {
  expect(permissionForPath('/admin/promotions')).toBe('promotions');
  expect(menu.some((m) => m.to === '/admin/promotions')).toBe(true);
});
