import { absoluteUrl } from './ImageEditor';

test('l’image par défaut part avec une adresse complète vers l’aperçu de la connexion', () => {
  expect(absoluteUrl('/static/media/login-fond.abc.webp')).toBe(`${window.location.origin}/static/media/login-fond.abc.webp`);
  expect(absoluteUrl('http://localhost:5258/media/home/x.webp')).toBe('http://localhost:5258/media/home/x.webp');
  expect(absoluteUrl('blob:http://localhost:3000/123')).toBe('blob:http://localhost:3000/123');
  expect(absoluteUrl(null)).toBe(null);
});
