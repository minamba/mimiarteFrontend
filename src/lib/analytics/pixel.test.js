import {
  disablePixel, flushPixelPending, hasPrivateParam, isPixelActive, loadPixel, pixelEvent, pixelPageView, resetPixel, PIXEL_SCRIPT_SRC,
} from './pixel';
import { resetTracker, setTrackingExcluded, trackEvent } from './tracker';
import { loadMetaPixelId, resetGaMeasurementId } from './config';
import { getAnalyticsConfig } from '../api/analyticsApi';

// Pixel Meta : chargé seulement avec marketing === true ; aucune donnée personnelle ; Purchase avec eventID.
jest.mock('../api/analyticsApi', () => ({ getAnalyticsConfig: jest.fn(), getAnalyticsReport: jest.fn() }));

const ID = '1234567890123';   // identifiant fictif (10 à 20 chiffres)
const GRANTED = { analytics: false, marketing: true, date: new Date().toISOString() };
// eslint-disable-next-line testing-library/no-node-access
const fbScripts = () => document.querySelectorAll('script[src*="facebook.net"]');
const calls = () => (window.fbq?.queue ?? []).map((args) => Array.from(args));
const tracks = () => calls().filter((c) => c[0] === 'track');
const goTo = (path) => window.history.replaceState({}, '', path);

beforeEach(() => {
  resetPixel();
  resetTracker();
  window.localStorage.clear();
  window.sessionStorage.clear();
  fbScripts().forEach((s) => s.remove());
  delete window.fbq;
  delete window._fbq;
  navigator.sendBeacon = jest.fn(() => true);
  goTo('/');
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter(Boolean)
    .forEach((n) => { document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`; });
});

describe('chargement', () => {
  test.each([
    ['sans consentement', null],
    ['refus', { analytics: false, marketing: false }],
    ['statistiques seules', { analytics: true, marketing: false }],
    ['ancien enregistrement', { analytics: true, marketing: false, legacy: true }],
    ['marketing non booléen', { analytics: true, marketing: 'true' }],
  ])('%s : aucun script facebook.net, window.fbq indéfini', (_, consent) => {
    expect(loadPixel(ID, consent)).toBe(false);
    expect(fbScripts()).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
    expect(trackEvent('add_to_cart', { slug: 'aube', value: 120 })).toBe(true);   // la mesure maison part quand même
    expect(window.fbq).toBeUndefined();
  });

  test('marketing accepté : 1 script, disablePushState avant le script, autoConfig false, consent grant, init sans 2e argument', () => {
    const appended = [];
    const spy = jest.spyOn(document.head, 'appendChild').mockImplementation(function append(node) {
      appended.push({ src: node.src, disablePushState: window.fbq?.disablePushState });
      return HTMLElement.prototype.appendChild.call(document.head, node);
    });
    expect(loadPixel(ID, GRANTED)).toBe(true);
    expect(loadPixel(ID, GRANTED)).toBe(true);   // une seule fois
    spy.mockRestore();
    expect(fbScripts()).toHaveLength(1);
    expect(fbScripts()[0].src).toBe(PIXEL_SCRIPT_SRC);
    expect(fbScripts()[0].async).toBe(true);
    expect(fbScripts()[0].dataset.mimiartePixel).toBe(ID);
    expect(appended).toEqual([{ src: PIXEL_SCRIPT_SRC, disablePushState: true }]);
    expect(calls()).toEqual([['set', 'autoConfig', false, ID], ['consent', 'grant'], ['init', ID]]);
    const init = calls().find((c) => c[0] === 'init');
    expect(init).toHaveLength(2);   // pas d'Advanced Matching
    expect(isPixelActive()).toBe(true);
  });

  test.each(['', '12345', '12345678901234567890123', '1234567890abc', ' 1234;alert(1)'])('identifiant invalide « %s » : pixel désactivé', (id) => {
    expect(loadPixel(id, GRANTED)).toBe(false);
    expect(fbScripts()).toHaveLength(0);
  });

  test('appareil de l’équipe ou page /admin : jamais chargé', () => {
    goTo('/admin/frequentation');
    expect(loadPixel(ID, GRANTED)).toBe(false);
    goTo('/');
    window.localStorage.setItem('mimiarte.appareil-equipe', '1');
    expect(loadPixel(ID, GRANTED)).toBe(false);
    expect(fbScripts()).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
  });

  test('identifiant : REACT_APP_META_PIXEL_ID d’abord, sinon metaPixelId de l’Api, validé', async () => {
    const before = process.env.REACT_APP_META_PIXEL_ID;
    try {
      process.env.REACT_APP_META_PIXEL_ID = ` ${ID} `;
      resetGaMeasurementId();
      await expect(loadMetaPixelId()).resolves.toBe(ID);
      process.env.REACT_APP_META_PIXEL_ID = 'pixel-abc';
      resetGaMeasurementId();
      await expect(loadMetaPixelId()).resolves.toBeNull();
      delete process.env.REACT_APP_META_PIXEL_ID;
      resetGaMeasurementId();
      getAnalyticsConfig.mockResolvedValue({ data: { metaPixelId: '9876543210' } });
      await expect(loadMetaPixelId()).resolves.toBe('9876543210');
      resetGaMeasurementId();
      getAnalyticsConfig.mockResolvedValue({ data: {} });   // absent aujourd'hui → ignoré
      await expect(loadMetaPixelId()).resolves.toBeNull();
    } finally {
      if (before === undefined) delete process.env.REACT_APP_META_PIXEL_ID; else process.env.REACT_APP_META_PIXEL_ID = before;
      resetGaMeasurementId();
    }
  });
});

describe('pages vues', () => {
  test('un PageView par route, pas de doublon sur la même adresse ; œuvre → ViewContent sans value', () => {
    loadPixel(ID, GRANTED);
    goTo('/'); pixelPageView('/');
    pixelPageView('/');
    goTo('/collections/abstrait'); pixelPageView('/collections/abstrait');
    goTo('/en/artworks/Aube-Doree'); pixelPageView('/en/artworks/Aube-Doree');
    expect(tracks()).toEqual([
      ['track', 'PageView'],
      ['track', 'PageView'],
      ['track', 'PageView'],
      ['track', 'ViewContent', { content_ids: ['aube-doree'], content_type: 'product', currency: 'EUR' }],
    ]);
  });

  test('admin, /auth, appareil de l’équipe : rien', () => {
    loadPixel(ID, GRANTED);
    goTo('/admin'); pixelPageView('/admin');
    goTo('/auth/callback'); pixelPageView('/auth/callback');
    goTo('/'); window.localStorage.setItem('mimiarte.appareil-equipe', '1');
    pixelPageView('/');
    expect(tracks()).toEqual([]);
  });

  test('pages à jeton personnel (suivi, avis, désinscription, paiement test) : rien ; confirmation : pas de PageView', () => {
    loadPixel(ID, GRANTED);
    ['/suivi/abc123', '/en/suivi/abc123', '/avis/abc123', '/desinscription', '/commande/paiement-test', '/commande/merci']
      .forEach((p) => { goTo(p); pixelPageView(p); });
    goTo('/suivi/abc123');
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    expect(tracks()).toEqual([]);
    goTo('/commande/merci');
    trackEvent('purchase', { value: 10, orderNumber: 'MA-1', slugs: ['aube'] });
    expect(tracks().map((c) => c[1])).toEqual(['Purchase']);
    goTo('/avis'); pixelPageView('/avis');   // liste publique des avis : autorisée
    expect(tracks().map((c) => c[1])).toEqual(['Purchase', 'PageView']);
  });

  test('sans pixel chargé : rien (pas de fbq créé)', () => {
    expect(pixelPageView('/')).toBe(false);
    expect(window.fbq).toBeUndefined();
  });
});

describe('événements du suivi central', () => {
  beforeEach(() => { loadPixel(ID, GRANTED); });

  test('AddToCart, ViewContent, InitiateCheckout : noms, EUR, value arrondi, content_ids', () => {
    goTo('/artworks/aube');
    trackEvent('add_to_cart', { slug: 'aube', value: 149.996 });
    trackEvent('artwork_view', { slug: 'Dunes-D-Or' });
    trackEvent('artwork_view', { slug: 'prix-connu', value: 80 });
    goTo('/checkout');
    trackEvent('begin_checkout', { value: 299.5, slugs: ['aube', 'dunes', 'aube'], numItems: 3 });
    expect(tracks()).toEqual([
      ['track', 'AddToCart', { content_ids: ['aube'], content_type: 'product', value: 150, currency: 'EUR' }],
      ['track', 'ViewContent', { content_ids: ['dunes-d-or'], content_type: 'product', currency: 'EUR' }],
      ['track', 'ViewContent', { content_ids: ['prix-connu'], content_type: 'product', value: 80, currency: 'EUR' }],
      ['track', 'InitiateCheckout', { content_ids: ['aube', 'dunes'], num_items: 3, value: 299.5, currency: 'EUR' }],
    ]);
  });

  test('Purchase avec {eventID: numéro de commande}', () => {
    goTo('/commande/merci');
    trackEvent('purchase', { value: 250, orderNumber: 'MA-2026-0042', slugs: ['aube'] });
    expect(tracks()).toEqual([
      ['track', 'Purchase', { content_ids: ['aube'], content_type: 'product', value: 250, currency: 'EUR' }, { eventID: 'MA-2026-0042' }],
    ]);
  });

  test('liste blanche : un objet commande avec e-mail, nom, téléphone, adresse → aucun champ personnel', () => {
    goTo('/commande/merci');
    const order = {
      number: 'MA-2026-0043', total: 99, email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai',
      phone: '+33612345678', address: '12 rue des Arts', city: 'Paris', postalCode: '75011',
    };
    trackEvent('purchase', { ...order, value: order.total, orderNumber: order.number, slugs: ['aube', 'camille@example.com', 'Paris 75011'] });
    pixelEvent('add_to_cart', { ...order, slug: 'camille@example.com', value: 0 });
    const text = JSON.stringify(calls());
    ['camille', 'Camille', 'Essai', '33612345678', 'rue des Arts', 'Paris', '75011'].forEach((s) => expect(text).not.toContain(s));
    const [purchase, add] = tracks();
    expect(Object.keys(purchase[2]).sort()).toEqual(['content_ids', 'content_type', 'currency', 'value']);
    expect(purchase[2].content_ids).toEqual(['aube']);
    expect(purchase[3]).toEqual({ eventID: 'MA-2026-0043' });
    expect(add).toEqual(['track', 'AddToCart', { currency: 'EUR' }]);   // ni slug invalide, ni value 0
  });

  test('noms inconnus ignorés ; équipe connectée : rien', () => {
    goTo('/');
    expect(pixelEvent('clic_inconnu', { value: 3 })).toBe(false);
    setTrackingExcluded(true);
    trackEvent('purchase', { value: 120, orderNumber: 'MA-1' });
    expect(tracks()).toEqual([]);
  });
});

describe('retrait du consentement', () => {
  test('consent revoke, cookies _fbp et _fbc effacés, plus aucun envoi', () => {
    loadPixel(ID, GRANTED);
    document.cookie = '_fbp=fb.1.123.456; path=/';
    document.cookie = '_fbc=fb.1.123.abc; path=/';
    document.cookie = 'autre=1; path=/';
    disablePixel();
    expect(calls()).toContainEqual(['consent', 'revoke']);
    expect(document.cookie).not.toMatch(/_fbp|_fbc/);
    expect(document.cookie).toContain('autre=1');
    expect(isPixelActive()).toBe(false);
    goTo('/artworks/aube');
    pixelPageView('/artworks/aube');
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    expect(tracks()).toEqual([]);
    // Nouvel accord dans la même page : consent grant, sans second script.
    expect(loadPixel(ID, GRANTED)).toBe(true);
    expect(calls().filter((c) => c[0] === 'consent')).toEqual([['consent', 'grant'], ['consent', 'revoke'], ['consent', 'grant']]);
    expect(fbScripts()).toHaveLength(1);
  });
});

describe('garde-fou : paramètre personnel dans l’adresse', () => {
  const DIRTY = [
    '/commande/merci?jeton=abc&commande=MA-1', '/?Token=x', '/collections?CODE=1', '/?email=a%40b.fr', '/?E-Mail=x',
    '/?mail=x', '/?utm_source=fb&JETON=abc', '/#jeton=abc', '/#/route?email=a', '/commande/merci#token=x',
  ];
  test.each(DIRTY)('%s : 0 script, fbq indéfini, rien n’est envoyé', (url) => {
    goTo(url);
    expect(hasPrivateParam()).toBe(true);
    expect(loadPixel(ID, GRANTED)).toBe(false);
    expect(fbScripts()).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
    expect(pixelPageView(url.split(/[?#]/)[0])).toBe(false);
    trackEvent('purchase', { value: 10, orderNumber: 'MA-1', slugs: ['aube'] });
    expect(window.fbq).toBeUndefined();
  });

  test.each(['/', '/?utm_source=fb&utm_campaign=noel', '/#section-2', '/?jetonnage=1', '/?codes=1', '/?mailing=oui'])(
    '%s : adresse propre (noms exacts seulement)', (url) => {
      goTo(url);
      expect(hasPrivateParam()).toBe(false);
    },
  );

  test('pixel actif puis adresse à jeton : ni PageView ni événement ; Purchase en attente, envoyé une fois après nettoyage', () => {
    loadPixel(ID, GRANTED);
    goTo('/commande/merci?jeton=abc&commande=MA-2026-0042');
    expect(pixelPageView('/artworks/aube')).toBe(false);
    trackEvent('add_to_cart', { slug: 'aube', value: 10 });
    trackEvent('purchase', { value: 250, orderNumber: 'MA-2026-0042', slugs: ['aube'], email: 'camille@example.com' });
    trackEvent('purchase', { value: 250, orderNumber: 'MA-2026-0042', slugs: ['aube'] });   // même commande : pas de doublon
    expect(tracks()).toEqual([]);
    expect(flushPixelPending()).toBe(false);   // adresse encore sale : rien
    expect(tracks()).toEqual([]);
    goTo('/commande/merci');
    expect(flushPixelPending()).toBe(true);
    flushPixelPending();
    expect(tracks()).toEqual([
      ['track', 'Purchase', { content_ids: ['aube'], content_type: 'product', value: 250, currency: 'EUR' }, { eventID: 'MA-2026-0042' }],
    ]);
    expect(JSON.stringify(calls())).not.toContain('camille');
  });

  test('accord donné sur une adresse à jeton : chargement différé, surveillance de l’adresse, puis script + Purchase une fois', () => {
    jest.useFakeTimers();
    try {
      goTo('/commande/merci?jeton=abc&commande=MA-7');
      expect(loadPixel(ID, GRANTED)).toBe(false);
      trackEvent('purchase', { value: 99, orderNumber: 'MA-7', slugs: ['aube'] });
      jest.advanceTimersByTime(2000);
      expect(fbScripts()).toHaveLength(0);
      expect(window.fbq).toBeUndefined();
      goTo('/commande/merci');
      jest.advanceTimersByTime(300);
      expect(fbScripts()).toHaveLength(1);
      expect(tracks()).toEqual([   // pas de PageView sur la confirmation
        ['track', 'Purchase', { content_ids: ['aube'], content_type: 'product', value: 99, currency: 'EUR' }, { eventID: 'MA-7' }],
      ]);
      jest.advanceTimersByTime(5000);
      expect(tracks()).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test('accord différé sur une autre page à paramètre : PageView de la page propre après nettoyage', () => {
    jest.useFakeTimers();
    try {
      goTo('/collections?email=a%40b.fr');
      expect(loadPixel(ID, GRANTED)).toBe(false);
      goTo('/collections');
      jest.advanceTimersByTime(300);
      expect(tracks()).toEqual([['track', 'PageView']]);
    } finally {
      jest.useRealTimers();
    }
  });

  test('retrait pendant l’attente : rien ne part après le nettoyage', () => {
    jest.useFakeTimers();
    try {
      goTo('/commande/merci?jeton=abc&commande=MA-8');
      loadPixel(ID, GRANTED);
      trackEvent('purchase', { value: 99, orderNumber: 'MA-8' });
      disablePixel();
      goTo('/commande/merci');
      jest.advanceTimersByTime(1000);
      expect(fbScripts()).toHaveLength(0);
      expect(window.fbq).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });

  test('sans accord : rien n’est mis en attente', () => {
    goTo('/commande/merci?jeton=abc&commande=MA-9');
    trackEvent('purchase', { value: 99, orderNumber: 'MA-9' });
    goTo('/commande/merci');
    flushPixelPending();
    expect(window.fbq).toBeUndefined();
  });
});
