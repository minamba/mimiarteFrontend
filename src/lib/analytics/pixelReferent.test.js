import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import {
  hasPrivateReferrer, isPixelActive, isTokenPath, loadPixel, pixelEvent, pixelPageView, resetPixel,
} from './pixel';
import { resetTracker } from './tracker';
import TokenPageReferrerPolicy from '../../components/analytics/TokenPageReferrerPolicy';

// Le vrai fbevents.js envoie document.referrer (paramètre rl). En même origine, c'est l'adresse COMPLÈTE de la page
// précédente : un référent qui porte un jeton refuse le pixel pour toute la page (ni script, ni stub, ni envoi).
const ID = '1234567890123';
const GRANTED = { analytics: false, marketing: true };
const ORIGIN = window.location.origin;   // http://localhost sous jsdom
const fbScripts = () => document.querySelectorAll('script[src*="facebook.net"]');   // eslint-disable-line testing-library/no-node-access
const tracks = () => (window.fbq?.queue ?? []).map((a) => Array.from(a)).filter((c) => c[0] === 'track');
const setReferrer = (ref) => Object.defineProperty(document, 'referrer', { configurable: true, get: () => ref });
const goTo = (path) => window.history.replaceState({}, '', path);

beforeEach(() => {
  resetPixel();
  resetTracker();
  window.localStorage.clear();
  fbScripts().forEach((s) => s.remove());
  delete window.fbq;
  delete window._fbq;
  navigator.sendBeacon = jest.fn(() => true);
  goTo('/artworks/aube');
});

afterEach(() => {
  resetPixel();
  delete document.referrer;   // retour au getter de jsdom
});

describe('référent de même origine qui porte un jeton : pixel refusé', () => {
  test.each([
    ['/suivi/x'],
    ['/en/suivi/x'],
    ['/avis/x'],
    ['/de/avis/x'],
    ['/Suivi/x'],
    ['/desinscription?e=abc'],
    ['/commande/paiement-test?commande=MA-1'],
    ['/?jeton=abc'],
    ['/artworks/aube?Token=abc'],
    ['/#token=abc'],
    ['/#/route?email=x'],
  ])('référent %s → 0 script, fbq indéfini, aucun envoi', (path) => {
    setReferrer(`${ORIGIN}${path}`);
    expect(hasPrivateReferrer()).toBe(true);
    expect(loadPixel(ID, GRANTED)).toBe(false);
    expect(pixelPageView('/artworks/aube')).toBe(false);
    expect(pixelEvent('add_to_cart', { slug: 'aube', value: 120 })).toBe(false);
    expect(pixelEvent('purchase', { orderNumber: 'MA-1', value: 120 })).toBe(false);
    expect(fbScripts()).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
    expect(isPixelActive()).toBe(false);
  });

  test('pas de mise en attente : l’adresse de la page nettoyée ensuite ne charge toujours rien', async () => {
    setReferrer(`${ORIGIN}/suivi/x`);
    goTo('/artworks/aube?jeton=abc');
    expect(loadPixel(ID, GRANTED)).toBe(false);
    expect(pixelEvent('purchase', { orderNumber: 'MA-1' })).toBe(false);
    goTo('/artworks/aube');
    await new Promise((r) => setTimeout(r, 400));   // la surveillance (250 ms) n'a rien à rejouer
    expect(fbScripts()).toHaveLength(0);
    expect(window.fbq).toBeUndefined();
  });
});

describe('référent sans jeton : pixel normal', () => {
  test.each([
    ['autre origine, même chemin à jeton', 'https://autre.example/suivi/x'],
    ['autre origine avec ?jeton', 'https://autre.example/?jeton=abc'],
    ['sous-domaine (autre origine)', 'http://boutique.localhost/suivi/x'],
    ['même origine, page propre', `${ORIGIN}/artworks/lune`],
    ['même origine, ?mailing= (nom non exact)', `${ORIGIN}/?mailing=hiver`],
    ['même origine, /suivi sans jeton', `${ORIGIN}/suivi`],
    ['aucun référent', ''],
    ['référent illisible', 'pas une adresse'],
  ])('%s → pixel chargé, PageView envoyé', (_, ref) => {
    setReferrer(ref);
    expect(hasPrivateReferrer()).toBe(false);
    expect(loadPixel(ID, GRANTED)).toBe(true);
    expect(fbScripts()).toHaveLength(1);
    expect(pixelPageView('/artworks/aube')).toBe(true);
    expect(tracks()[0]).toEqual(['track', 'PageView']);
  });
});

test('isTokenPath : pages à jeton avec ou sans préfixe de langue, pas les autres', () => {
  ['/suivi/x', '/en/suivi/x', '/ar/avis/x', '/desinscription', '/desinscription/', '/commande/paiement-test', '/AVIS/x', '/fr/suivi/x', '/xx/desinscription']
    .forEach((p) => expect([p, isTokenPath(p)]).toEqual([p, true]));
  ['/', '/suivi', '/artworks/aube', '/commande', '/commande/merci', '/avisx/y', '/en/artworks/suivi', undefined]
    .forEach((p) => expect([p, isTokenPath(p)]).toEqual([p, false]));
});

describe('<meta name="referrer"> sur les pages à jeton', () => {
  const metas = () => [...document.querySelectorAll('meta[name="referrer"]')];   // eslint-disable-line testing-library/no-node-access
  let go;
  const Nav = () => { go = useNavigate(); return null; };
  const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><TokenPageReferrerPolicy /><Nav /></MemoryRouter>);

  test('posée sur /suivi/:jeton dès le rendu, retirée en quittant la route, politique par défaut remise avant', () => {
    const removed = [];
    const spy = jest.spyOn(Element.prototype, 'remove').mockImplementation(function remove() {
      if (this.name === 'referrer') removed.push(this.content);
      return this.parentNode?.removeChild(this);   // eslint-disable-line testing-library/no-node-access
    });
    try {
      renderAt('/suivi/jeton-demo');
      expect(metas().map((m) => m.content)).toEqual(['no-referrer']);
      act(() => go('/artworks/aube'));
      expect(metas()).toHaveLength(0);
      expect(removed).toEqual(['strict-origin-when-cross-origin']);
    } finally {
      spy.mockRestore();   // sinon resetMocks (CRA) laisse remove() sans effet pour les tests suivants
    }
  });

  test.each(['/en/suivi/x', '/avis/x', '/desinscription', '/commande/paiement-test'])('%s : no-referrer', (path) => {
    const { unmount } = renderAt(path);
    expect(metas().map((m) => m.content)).toEqual(['no-referrer']);
    unmount();
    expect(metas()).toHaveLength(0);
  });

  test('page ordinaire : aucune balise ; d’une page à jeton à l’autre : une seule balise', () => {
    renderAt('/artworks/aube');
    expect(metas()).toHaveLength(0);
    act(() => go('/suivi/a'));
    act(() => go('/en/avis/b'));
    expect(metas()).toHaveLength(1);
    act(() => go('/commande'));
    expect(metas()).toHaveLength(0);
  });
});
