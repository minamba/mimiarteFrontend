import { gaEvent, gaPageView, isGaLoaded, loadGa, resetGa } from './ga';
import { isClarityLoaded, loadClarity, resetClarity } from './clarity';
import { hasPrivateParam, hasPrivateReferrer, isPrivateUrl, isTokenPath, thirdPartyBlocked } from './privatePage';
import * as pixel from './pixel';

// Google Analytics et Clarity : même règle que le pixel (privatePage.js), vérifiée au plus bas niveau
// (loadGa, loadClarity, gaPageView, gaEvent), au moment même de l'appel, sur l'adresse réelle de la page.

const GA = 'G-TEST000000';
const CLARITY = 'testclarity1';
// eslint-disable-next-line testing-library/no-node-access
const scripts = () => [...document.querySelectorAll('script')].map((s) => s.src).filter((s) => /googletagmanager|clarity\.ms/.test(s));
const gaCalls = () => (window.dataLayer ?? []).map((a) => Array.from(a));
const pageViews = () => gaCalls().filter((c) => c[0] === 'event' && c[1] === 'page_view');
const setReferrer = (value) => Object.defineProperty(document, 'referrer', { configurable: true, get: () => value });

beforeEach(() => {
  resetGa();
  resetClarity();
  delete window.gtag;
  delete window.dataLayer;
  delete window.clarity;
  // eslint-disable-next-line testing-library/no-node-access
  document.querySelectorAll('script').forEach((s) => s.remove());
  setReferrer('');
  window.history.replaceState(null, '', '/');
});

afterAll(() => setReferrer(''));

const PRIVATE_URLS = [
  '/suivi/x', '/SUIVI/x', '/en/suivi/x', '/xx/Avis/x', '/desinscription?e=abc', '/commande/paiement-test',
  '/artworks/aube?jeton=abc', '/#token=abc',
];

describe.each(PRIVATE_URLS)('adresse privée %s', (url) => {
  test('loadGa et loadClarity refusent : 0 script, gtag, dataLayer et clarity indéfinis', () => {
    window.history.replaceState(null, '', url);
    expect(loadGa(GA)).toBe(false);
    expect(loadClarity(CLARITY)).toBe(false);
    expect(scripts()).toEqual([]);
    expect(window.gtag).toBeUndefined();
    expect(window.dataLayer).toBeUndefined();
    expect(window.clarity).toBeUndefined();
    expect(isGaLoaded()).toBe(false);
    expect(isClarityLoaded()).toBe(false);
  });

  test('GA déjà chargé sur une page propre : 0 page_view ni événement sur l’adresse privée', () => {
    expect(loadGa(GA)).toBe(true);
    window.history.replaceState(null, '', url);
    gaPageView(window.location.pathname);
    gaPageView('/artworks/aube');   // chemin propre demandé, adresse réelle privée : refusé quand même
    gaEvent('purchase', { value: 10 });
    expect(pageViews()).toEqual([]);
    expect(gaCalls().filter((c) => c[0] === 'event')).toEqual([]);
  });
});

test('référent de même origine /suivi/x : GA et Clarity refusés pour toute la page', () => {
  window.history.replaceState(null, '', '/artworks/aube');
  setReferrer(`${window.location.origin}/suivi/x`);
  expect(thirdPartyBlocked()).toBe(true);
  expect(loadGa(GA)).toBe(false);
  expect(loadClarity(CLARITY)).toBe(false);
  expect(scripts()).toEqual([]);
  expect(window.gtag).toBeUndefined();
  expect(window.clarity).toBeUndefined();
});

test('référent d’une autre origine : rien n’est bloqué', () => {
  window.history.replaceState(null, '', '/artworks/aube');
  setReferrer('https://exemple.invalid/suivi/x');
  expect(thirdPartyBlocked()).toBe(false);
  expect(loadGa(GA)).toBe(true);
});

test('page normale : GA et Clarity chargés, page_view /artworks/aube une fois', () => {
  window.history.replaceState(null, '', '/artworks/aube');
  expect(loadGa(GA)).toBe(true);
  expect(loadClarity(CLARITY)).toBe(true);
  gaPageView('/artworks/aube');
  expect(scripts()).toEqual([
    `https://www.googletagmanager.com/gtag/js?id=${GA}`,
    `https://www.clarity.ms/tag/${CLARITY}`,
  ]);
  expect(typeof window.gtag).toBe('function');
  expect(typeof window.clarity).toBe('function');
  expect(pageViews()).toEqual([['event', 'page_view', expect.objectContaining({ page_path: '/artworks/aube' })]]);
});

test('gaPageView refuse un chemin à jeton même si l’adresse réelle est propre', () => {
  loadGa(GA);
  gaPageView('/suivi/x');
  gaPageView('/en/Avis/x');
  expect(pageViews()).toEqual([]);
});

test('isPrivateUrl = page à jeton OU paramètre privé (requête ou fragment)', () => {
  expect(isPrivateUrl({ pathname: '/suivi/x', search: '', hash: '' })).toBe(true);
  expect(isPrivateUrl({ pathname: '/artworks/aube', search: '?jeton=a', hash: '' })).toBe(true);
  expect(isPrivateUrl({ pathname: '/', search: '', hash: '#/r?email=a' })).toBe(true);
  expect(isPrivateUrl(new URL('http://localhost/avis/x'))).toBe(true);
  expect(isPrivateUrl({ pathname: '/artworks/aube', search: '?mailing=1', hash: '' })).toBe(false);
  expect(isPrivateUrl({ pathname: '/suivi', search: '', hash: '' })).toBe(false);
  expect(isPrivateUrl({ pathname: '/avis', search: '', hash: '' })).toBe(false);
  expect(isPrivateUrl(null)).toBe(false);
});

test('pixel.js réexporte la même règle (aucune copie)', () => {
  expect(pixel.isTokenPath).toBe(isTokenPath);
  expect(pixel.hasPrivateParam).toBe(hasPrivateParam);
  expect(pixel.hasPrivateReferrer).toBe(hasPrivateReferrer);
});
