import {
  isExcludedPath, pageInfo, readUtm, resetTracker, setTrackingExcluded, trackEvent, trackPageview, HIT_URL,
} from './tracker';

const sent = () => navigator.sendBeacon.mock.calls.map(([, blob]) => blob);
const readBlob = (blob) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(JSON.parse(reader.result));
  reader.readAsText(blob);
});

beforeEach(() => {
  resetTracker();
  navigator.sendBeacon = jest.fn(() => true);
  Object.defineProperty(document, 'referrer', { value: 'https://www.google.fr/', configurable: true });
  window.history.replaceState({}, '', '/?utm_source=instagram&utm_medium=social&utm_campaign=noel');
});

test('pages exclues : administration et retour de connexion', () => {
  expect(isExcludedPath('/admin')).toBe(true);
  expect(isExcludedPath('/admin/frequentation')).toBe(true);
  expect(isExcludedPath('/auth/callback')).toBe(true);
  expect(isExcludedPath('/artworks/aube')).toBe(false);
  expect(isExcludedPath('/administration-fiscale')).toBe(false);
});

test('œuvre ou exposition reconnue dans le chemin', () => {
  expect(pageInfo('/artworks/Aube-Doree')).toEqual({ artworkSlug: 'aube-doree' });
  expect(pageInfo('/expositions/abstrait')).toEqual({ exhibitionSlug: 'abstrait' });
  expect(pageInfo('/collections/abstrait')).toEqual({});
});

test('paramètres utm lus dans l’adresse', () => {
  expect(readUtm('?utm_source=newsletter&utm_medium=email')).toEqual({ utmSource: 'newsletter', utmMedium: 'email', utmCampaign: undefined });
});

test('le référent et les utm ne partent qu’avec la page d’arrivée', async () => {
  trackPageview('/');
  trackPageview('/artworks/aube');
  expect(navigator.sendBeacon).toHaveBeenCalledTimes(2);
  expect(navigator.sendBeacon.mock.calls[0][0]).toBe(HIT_URL);
  const [first, second] = await Promise.all(sent().map(readBlob));
  expect(first).toMatchObject({ type: 'page', path: '/', landing: true, referrer: 'https://www.google.fr/', utmSource: 'instagram', utmCampaign: 'noel' });
  expect(second).toMatchObject({ type: 'page', path: '/artworks/aube', landing: false });
  expect(second.referrer).toBeUndefined();
  expect(second.utmSource).toBeUndefined();
});

test('rien n’est envoyé pour l’équipe ni pour les pages d’administration', () => {
  trackPageview('/admin/collections');
  setTrackingExcluded(true);
  trackPageview('/');
  trackEvent('purchase', { value: 120 });
  expect(navigator.sendBeacon).not.toHaveBeenCalled();
});

test('événements : seuls les noms prévus partent, avec le montant arrondi', async () => {
  expect(trackEvent('clic_inconnu')).toBe(false);
  trackEvent('purchase', { value: 249.999, slug: 'aube' });
  const [event] = await Promise.all(sent().map(readBlob));
  expect(event).toMatchObject({ type: 'event', name: 'purchase', slug: 'aube', value: 250 });
});

test('appareil de l’équipe : plus rien n’est compté, même déconnecté', () => {
  const { markStaffDevice, isStaffDevice, trackPageview: page, resetTracker: reset } = jest.requireActual('./tracker');
  reset();
  markStaffDevice(true);
  expect(isStaffDevice()).toBe(true);
  expect(page('/artworks/dunes-d-or')).toBe(false);
  markStaffDevice(false);
  expect(isStaffDevice()).toBe(false);
});
