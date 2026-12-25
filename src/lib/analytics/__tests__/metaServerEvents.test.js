import axios from 'axios';
import { disablePixel, loadPixel, pixelPageView, resetPixel } from '../pixel';
import { resetTracker, trackEvent } from '../tracker';
import { CONSENT_KEY, saveConsent } from '../consent';
import { hasAdsConsent, metaHeaders, META_EVENTS_URL, newMetaEventId, sendServerEvent } from '../metaServerEvents';
import { setupHttp } from '../../api/http';
import { confirmTestPayment, createCheckout, quoteCart } from '../../api/orderApi';

// API Conversions Meta, côté navigateur : même eventID pour le pixel et pour notre serveur ; rien sans accord.
const ID = '1234567890123';   // identifiant fictif
const EVENT_ID = /^[A-Za-z0-9._:-]{1,100}$/;
const tracks = () => (window.fbq?.queue ?? []).map((a) => Array.from(a)).filter((c) => c[0] === 'track');
const goTo = (path) => window.history.replaceState({}, '', path);
const serverCalls = () => global.fetch.mock.calls.filter(([url]) => url === META_EVENTS_URL);
const bodyOf = ([, options]) => JSON.parse(options.body);
const accept = () => { saveConsent(false, true); return loadPixel(ID, { marketing: true }); };
const originalFetch = global.fetch;
const originalCrypto = Object.getOwnPropertyDescriptor(global, 'crypto');
const setCrypto = (value) => Object.defineProperty(global, 'crypto', { configurable: true, writable: true, value });

beforeEach(() => {
  resetPixel();
  resetTracker();
  window.localStorage.clear();
  document.querySelectorAll('script[src*="facebook.net"]').forEach((s) => s.remove());   // eslint-disable-line testing-library/no-node-access
  delete window.fbq;
  delete window._fbq;
  navigator.sendBeacon = jest.fn(() => true);
  global.fetch = jest.fn(() => Promise.resolve({ status: 202 }));
  goTo('/');
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalCrypto) Object.defineProperty(global, 'crypto', originalCrypto); else delete global.crypto;
});

describe('même eventID pour le pixel et le serveur', () => {
  const both = () => {
    const sent = tracks().filter((c) => c[1] !== 'PageView');
    expect(sent).toHaveLength(1);
    expect(serverCalls()).toHaveLength(1);
    const [, name, params, options] = sent[0];
    const body = bodyOf(serverCalls()[0]);
    expect(options.eventID).toMatch(EVENT_ID);
    expect(options).toEqual({ eventID: body.eventId });
    expect(body.eventName).toBe(name);
    return { name, params, body };
  };

  test('ViewContent, à l’affichage d’une œuvre (sans prix : pas de value)', () => {
    accept();
    goTo('/en/artworks/Aube');
    pixelPageView('/en/artworks/Aube');
    const { name, params, body } = both();
    expect(name).toBe('ViewContent');
    expect(params).toEqual({ content_ids: ['aube'], content_type: 'product', currency: 'EUR' });
    expect(body).toEqual({ eventName: 'ViewContent', eventId: body.eventId, contentIds: ['aube'], currency: 'EUR' });
    expect(body.eventId).toMatch(/^viewcontent-/);
  });

  test('AddToCart', () => {
    accept();
    goTo('/artworks/aube');
    trackEvent('add_to_cart', { slug: 'aube', value: 149.996 });
    const { name, params, body } = both();
    expect(name).toBe('AddToCart');
    expect(params).toEqual({ content_ids: ['aube'], content_type: 'product', value: 150, currency: 'EUR' });
    expect(body).toEqual({ eventName: 'AddToCart', eventId: body.eventId, contentIds: ['aube'], value: 150, currency: 'EUR' });
  });

  test('InitiateCheckout, avec le nombre d’articles', () => {
    accept();
    goTo('/checkout');
    trackEvent('begin_checkout', { value: 299.5, slugs: ['aube', 'dunes'], numItems: 3 });
    const { name, params, body } = both();
    expect(name).toBe('InitiateCheckout');
    expect(params).toEqual({ content_ids: ['aube', 'dunes'], num_items: 3, value: 299.5, currency: 'EUR' });
    expect(body).toEqual({ eventName: 'InitiateCheckout', eventId: body.eventId, contentIds: ['aube', 'dunes'], value: 299.5, currency: 'EUR', numItems: 3 });
  });

  test('requête : POST JSON, keepalive, consentement, adresse sans « ? » ni « # » ; un id par événement', () => {
    accept();
    goTo('/artworks/aube?utm_source=fb&fbclid=abc#avis');
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    const [first, second] = serverCalls();
    expect(first[1]).toMatchObject({ method: 'POST', keepalive: true });
    expect(first[1].headers).toEqual({
      'Content-Type': 'application/json', 'X-Meta-Consent': '1', 'X-Meta-Source-Url': `${window.location.origin}/artworks/aube`,
    });
    expect(bodyOf(first).eventId).not.toBe(bodyOf(second).eventId);
  });
});

test('newMetaEventId : randomUUID s’il existe, sinon horodatage et hasard en base 36', () => {
  setCrypto({ randomUUID: () => '11111111-2222-4333-8444-555555555555' });
  expect(newMetaEventId('AddToCart')).toBe('addtocart-11111111-2222-4333-8444-555555555555');
  setCrypto(undefined);
  const ids = Array.from({ length: 50 }, () => newMetaEventId('InitiateCheckout'));
  ids.forEach((id) => { expect(id).toMatch(EVENT_ID); expect(id).toMatch(/^initiatecheckout-\d+-[0-9a-z]*$/); });
  expect(new Set(ids).size).toBe(50);
});

describe('rien sans accord', () => {
  const tryAll = () => {
    trackEvent('artwork_view', { slug: 'aube' });
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    trackEvent('begin_checkout', { slugs: ['aube'], value: 10, numItems: 1 });
    sendServerEvent('AddToCart', 'addtocart-1', { currency: 'EUR' });
  };
  const expectNothing = () => {
    expect(serverCalls()).toHaveLength(0);
    expect(metaHeaders()).toEqual({});
  };

  test('aucun choix, refus, statistiques seules', () => {
    [null, [false, false], [true, false]].forEach((choice) => {
      if (choice) saveConsent(...choice);
      expect(hasAdsConsent()).toBe(false);
      tryAll();
      expectNothing();
    });
  });

  test('accord retiré : pixel et serveur se taisent', () => {
    accept();
    expect(metaHeaders()).not.toEqual({});
    saveConsent(false, false);
    disablePixel();
    tryAll();
    expectNothing();
    expect(tracks()).toEqual([]);
  });

  test('choix effacé du navigateur, pixel encore actif : plus rien vers le serveur', () => {
    accept();
    window.localStorage.removeItem(CONSENT_KEY);
    tryAll();
    expectNothing();
  });

  test('accord donné mais pixel non chargé (aucun identifiant) : rien', () => {
    saveConsent(true, true);
    tryAll();
    expectNothing();
  });

  test('appareil de l’équipe et administration : rien', () => {
    accept();
    goTo('/admin/oeuvres');
    tryAll();
    expectNothing();
    goTo('/');
    window.localStorage.setItem('mimiarte.appareil-equipe', '1');
    tryAll();
    expectNothing();
  });

  test.each([
    '/suivi/abc', '/en/suivi/abc', '/avis/abc', '/desinscription', '/commande/paiement-test', '/commande/merci', '/en/commande/merci',
    '/artworks/aube?jeton=abc', '/#token=abc',
  ])('page privée %s : rien', (path) => {
    accept();
    goTo(path);
    tryAll();
    expectNothing();
  });
});

describe('le parcours continue quand le serveur ne répond pas', () => {
  test.each([
    ['rejet', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['erreur immédiate', () => { throw new Error('bloqué'); }],
  ])('%s : aucune erreur, le pixel est parti', async (_, impl) => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      global.fetch.mockImplementation(impl);
      accept();
      expect(trackEvent('add_to_cart', { slug: 'aube', value: 10 })).toBe(true);
      await new Promise((r) => setTimeout(r, 20));
      expect(serverCalls()).toHaveLength(1);
      expect(tracks().map((c) => c[1])).toEqual(['AddToCart']);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});

test('Purchase : eventID = numéro de commande, jamais envoyé au serveur par le navigateur', () => {
  accept();
  ['/commande/merci', '/'].forEach((path) => {
    goTo(path);
    trackEvent('purchase', { value: 250, orderNumber: 'MA-2026-0042', slugs: ['aube'] });
  });
  expect(sendServerEvent('Purchase', 'MA-2026-0042', { value: 250 })).toBe(false);
  expect(tracks().map((c) => [c[1], c[3]])).toEqual([['Purchase', { eventID: 'MA-2026-0042' }], ['Purchase', { eventID: 'MA-2026-0042' }]]);
  expect(serverCalls()).toHaveLength(0);
});

describe('création du paiement (vrai axios, réseau simulé)', () => {
  const originalAdapter = axios.defaults.adapter;
  const sent = [];
  const metaKeys = (config) => Object.keys(config.headers.toJSON()).filter((k) => /^x-meta-/i.test(k));

  beforeAll(() => setupHttp({ getState: () => ({ auth: { accessToken: null } }), dispatch: () => {} }));
  beforeEach(() => {
    sent.length = 0;
    axios.defaults.adapter = async (config) => { sent.push(config); return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; };
    goTo('/checkout?utm_source=fb#x');
  });
  afterAll(() => { axios.defaults.adapter = originalAdapter; });

  test('accord donné : consentement et adresse de la page, sur la création seulement', async () => {
    accept();
    await createCheckout({ lines: [] });
    await quoteCart([], 'FR', 'fr');
    await confirmTestPayment('MA-1', 'x');
    expect(sent).toHaveLength(3);
    expect(sent[0].headers.get('X-Meta-Consent')).toBe('1');
    expect(sent[0].headers.get('X-Meta-Source-Url')).toBe(`${window.location.origin}/checkout`);
    expect(metaKeys(sent[1])).toEqual([]);
    expect(metaKeys(sent[2])).toEqual([]);
  });

  test('refus ou accord retiré : aucun en-tête X-Meta-*', async () => {
    saveConsent(true, false);
    await createCheckout({ lines: [] });
    accept();
    saveConsent(true, false);
    disablePixel();
    await createCheckout({ lines: [] });
    expect(sent).toHaveLength(2);
    sent.forEach((config) => expect(metaKeys(config)).toEqual([]));
  });
});
