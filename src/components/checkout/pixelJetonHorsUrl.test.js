import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { BrowserRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { CheckoutDonePage, DONE_KEY } from './CheckoutResultPages';
import { trackOrder } from '../../lib/api/orderApi';
import { loadPixel, resetPixel } from '../../lib/analytics/pixel';
import { resetTracker } from '../../lib/analytics/tracker';

// Confirmation : le jeton de suivi est lu, gardé dans l'onglet (sessionStorage), puis ôté de l'adresse AVANT le pixel Meta
// (le vrai fbevents.js joint l'adresse complète, paramètre dl). Le Purchase part une fois, avec une adresse propre.
jest.mock('../../lib/api/orderApi', () => ({ ...jest.requireActual('../../lib/api/orderApi'), trackOrder: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../orders/OrderTracking', () => () => null);

const ID = '1234567890123';
const JETON_TEST = 'jt-demo-7f3a9c';
const NUMBER = 'MA-2026-0042';
const order = {
  number: NUMBER, status: 'confirmee', total: 250, firstName: 'Camille',
  items: [{ slug: 'aube', title: 'Aube', quantity: 1 }],
};

// Adresse de la page au moment de chaque fbq('track', …) : window.fbq est enveloppé dès sa création par pixel.js.
let fbqReal;
let hrefs;
const installFbqRecorder = () => {
  fbqReal = undefined;
  Object.defineProperty(window, 'fbq', {
    configurable: true,
    get: () => fbqReal,
    set: (v) => {
      const wrapped = function fbq(...args) {
        if (args[0] === 'track') hrefs.push(window.location.href);
        return v(...args);
      };
      Object.defineProperty(wrapped, 'queue', { get: () => v.queue });   // pixel.js crée la file après l'affectation
      fbqReal = wrapped;
    },
  });
};
const purchases = () => (window.fbq?.queue ?? []).map((a) => Array.from(a)).filter((c) => c[0] === 'track' && c[1] === 'Purchase');
const fbScripts = () => document.querySelectorAll('script[src*="facebook.net"]');   // eslint-disable-line testing-library/no-node-access
const renderDone = () => render(
  <Provider store={createStore(rootReducer)}><BrowserRouter><CheckoutDonePage /></BrowserRouter></Provider>,
);
const dirtyUrl = (prefix = '') => `${prefix}/commande/merci?jeton=${JETON_TEST}&commande=${NUMBER}`;

beforeEach(() => {
  jest.useRealTimers();
  resetPixel();
  resetTracker();
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete window.fbq;
  delete window._fbq;
  hrefs = [];
  installFbqRecorder();
  fbScripts().forEach((s) => s.remove());
  navigator.sendBeacon = jest.fn(() => true);
  window.history.replaceState(null, '', '/');
  trackOrder.mockReset();
  trackOrder.mockResolvedValue({ data: order });
});

afterEach(() => {
  resetPixel();
  delete window.fbq;
});

test('pixel déjà actif : adresse nettoyée au montage, jeton gardé en sessionStorage, Purchase une fois, sans jeton dans l’adresse', async () => {
  loadPixel(ID, { marketing: true });   // accepté sur une page précédente
  window.history.replaceState(null, '', dirtyUrl());
  renderDone();
  expect(window.location.pathname).toBe('/commande/merci');
  expect(window.location.search).toBe('');
  expect(window.location.hash).toBe('');
  expect(JSON.parse(window.sessionStorage.getItem(DONE_KEY))).toEqual({ derniere: NUMBER, jetons: { [NUMBER]: JETON_TEST } });
  await waitFor(() => expect(purchases()).toHaveLength(1));
  expect(trackOrder).toHaveBeenCalledWith(JETON_TEST);
  expect(purchases()[0][3]).toEqual({ eventID: NUMBER });
  expect(hrefs.length).toBeGreaterThan(0);
  hrefs.forEach((h) => expect(h).not.toMatch(/jeton|commande=/i));
  expect(JSON.stringify(window.fbq.queue.map((a) => Array.from(a)))).not.toContain(JETON_TEST);
});

test('pixel accepté pendant que l’adresse porte le jeton : chargement différé, puis Purchase une fois après le nettoyage', async () => {
  window.history.replaceState(null, '', dirtyUrl());
  expect(loadPixel(ID, { marketing: true })).toBe(false);   // garde-fou : ni script ni fbq
  expect(fbScripts()).toHaveLength(0);
  expect(window.fbq).toBeUndefined();
  renderDone();
  expect(window.location.search).toBe('');
  await waitFor(() => expect(purchases()).toHaveLength(1), { timeout: 2000 });
  expect(fbScripts()).toHaveLength(1);
  expect(purchases()[0][3]).toEqual({ eventID: NUMBER });
  hrefs.forEach((h) => expect(h).not.toContain(JETON_TEST));
  await new Promise((r) => setTimeout(r, 400));
  expect(purchases()).toHaveLength(1);   // pas de doublon par la file d’attente
});

test('langue dans l’adresse : /en/commande/merci gardé, seuls les paramètres sont ôtés', async () => {
  window.history.replaceState(null, '', dirtyUrl('/en'));
  renderDone();
  expect(window.location.pathname).toBe('/en/commande/merci');
  expect(window.location.search).toBe('');
  expect(await screen.findByText(/Merci/)).toBeInTheDocument();
});

test('rechargement sans paramètre : commande relue dans le sessionStorage (état de l’historique ou dernière commande)', async () => {
  loadPixel(ID, { marketing: true });
  window.history.replaceState(null, '', dirtyUrl());
  const { unmount } = renderDone();
  await waitFor(() => expect(purchases()).toHaveLength(1));
  unmount();
  expect(window.location.search).toBe('');

  renderDone();   // rechargement : même entrée d'historique (state { commande })
  await waitFor(() => expect(trackOrder).toHaveBeenCalledTimes(2));
  expect(trackOrder).toHaveBeenLastCalledWith(JETON_TEST);
  expect(await screen.findByText(new RegExp(NUMBER))).toBeInTheDocument();

  window.history.replaceState(null, '', '/commande/merci');   // sans état d'historique : la dernière commande
  renderDone();
  await waitFor(() => expect(trackOrder).toHaveBeenCalledTimes(3));
  expect(trackOrder).toHaveBeenLastCalledWith(JETON_TEST);
  await new Promise((r) => setTimeout(r, 30));
  expect(purchases()).toHaveLength(1);   // Purchase une seule fois malgré les rechargements
});

test('rien dans l’adresse ni dans le sessionStorage : message « lien incomplet », sans appel ni plantage', () => {
  window.history.replaceState(null, '', '/commande/merci');
  renderDone();
  expect(screen.getByText(/Lien incomplet/)).toBeInTheDocument();
  expect(trackOrder).not.toHaveBeenCalled();
});

test('sessionStorage illisible : la page marche quand même avec le jeton de l’adresse', async () => {
  window.sessionStorage.setItem(DONE_KEY, '{pas du json');
  window.history.replaceState(null, '', dirtyUrl());
  renderDone();
  expect(window.location.search).toBe('');
  await waitFor(() => expect(trackOrder).toHaveBeenCalledWith(JETON_TEST));
});

describe('référent de la confirmation (garde-fou du référent, 2255b) : Purchase non concerné', () => {
  afterEach(() => { delete document.referrer; });
  test.each([
    ['/commande (même origine)', `${window.location.origin}/commande`],
    ['prestataire de paiement (autre origine)', 'https://paiement.exemple/session/abc?token=x'],
  ])('référent %s : Purchase envoyé une seule fois', async (_, ref) => {
    Object.defineProperty(document, 'referrer', { configurable: true, get: () => ref });
    window.history.replaceState(null, '', dirtyUrl());
    loadPixel(ID, { marketing: true });
    renderDone();
    await waitFor(() => expect(purchases()).toHaveLength(1), { timeout: 2000 });
    await new Promise((r) => setTimeout(r, 400));
    expect(purchases()).toHaveLength(1);
    expect(purchases()[0][3]).toEqual({ eventID: NUMBER });
  });

  test('référent /suivi/<jeton> (même origine) : rien ne part, pas même Purchase', async () => {
    Object.defineProperty(document, 'referrer', { configurable: true, get: () => `${window.location.origin}/suivi/${JETON_TEST}` });
    window.history.replaceState(null, '', dirtyUrl());
    loadPixel(ID, { marketing: true });
    renderDone();
    await waitFor(() => expect(trackOrder).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 400));
    expect(window.fbq).toBeUndefined();
    expect(fbScripts()).toHaveLength(0);
  });
});
