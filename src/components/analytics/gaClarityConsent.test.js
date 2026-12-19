import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import CookieConsent from './CookieConsent';
import AnalyticsTracker from './AnalyticsTracker';
import { CheckoutDonePage } from '../checkout/CheckoutResultPages';
import { getAnalyticsConfig } from '../../lib/api/analyticsApi';
import { trackOrder } from '../../lib/api/orderApi';
import { resetGaMeasurementId } from '../../lib/analytics/config';
import { saveConsent } from '../../lib/analytics/consent';
import { resetGa } from '../../lib/analytics/ga';
import { resetClarity } from '../../lib/analytics/clarity';
import { resetPixel } from '../../lib/analytics/pixel';
import { resetTracker } from '../../lib/analytics/tracker';

// Bandeau + suivi des pages, sur l'adresse RÉELLE (BrowserRouter) : aucune balise googletagmanager / clarity, ni gtag,
// ni clarity, ni page_view sur une page privée, même avec « Statistiques » accepté (au montage ou sur la page même).
jest.mock('../../lib/api/analyticsApi', () => ({ getAnalyticsConfig: jest.fn(), getAnalyticsReport: jest.fn() }));
jest.mock('../../lib/api/orderApi', () => ({ ...jest.requireActual('../../lib/api/orderApi'), trackOrder: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../orders/OrderTracking', () => () => null);

const GA = 'G-TEST000000';
const CLARITY = 'testclarity1';
// eslint-disable-next-line testing-library/no-node-access
const scripts = () => [...document.querySelectorAll('script')].map((s) => s.src).filter((s) => /googletagmanager|clarity\.ms/.test(s));
const gaCalls = () => (window.dataLayer ?? []).map((a) => Array.from(a));
const gaEvents = (name) => gaCalls().filter((c) => c[0] === 'event' && c[1] === name);
const setReferrer = (value) => Object.defineProperty(document, 'referrer', { configurable: true, get: () => value });
const store = () => createStore(rootReducer, { auth: { initialized: true, user: null } });
const renderSite = () => render(
  <Provider store={store()}>
    <BrowserRouter>
      <Routes>
        <Route path="/commande/merci" element={<CheckoutDonePage />} />
        <Route path="*" element={<Nettoyer />} />
      </Routes>
      <AnalyticsTracker />
      <CookieConsent />
    </BrowserRouter>
  </Provider>,
);
// Nettoyage de l'adresse par le routeur (navigate replace, comme la confirmation) déclenché à la demande du test.
const Nettoyer = () => {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate({ pathname: window.location.pathname }, { replace: true })}>nettoyer</button>;
};
const settle = () => act(() => new Promise((r) => { setTimeout(r, 50); }));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetGaMeasurementId();
  resetGa();
  resetClarity();
  resetPixel();
  resetTracker();
  delete window.gtag;
  delete window.dataLayer;
  delete window.clarity;
  // eslint-disable-next-line testing-library/no-node-access
  document.querySelectorAll('script').forEach((s) => s.remove());
  setReferrer('');
  navigator.sendBeacon = jest.fn(() => true);
  getAnalyticsConfig.mockReset();
  getAnalyticsConfig.mockResolvedValue({ data: { googleMeasurementId: GA, clarityProjectId: CLARITY } });
  trackOrder.mockReset();
  window.history.replaceState(null, '', '/');
});

afterAll(() => setReferrer(''));

const expectNothing = () => {
  expect(scripts()).toEqual([]);
  expect(window.gtag).toBeUndefined();
  expect(window.clarity).toBeUndefined();
  expect(gaEvents('page_view')).toEqual([]);
};

describe.each([
  '/suivi/x', '/SUIVI/x', '/en/suivi/x', '/xx/Avis/x', '/desinscription?e=abc', '/commande/paiement-test',
  '/artworks/aube?jeton=abc', '/#token=abc',
])('page privée %s, « Statistiques » accepté', (url) => {
  test('au chargement : 0 script, gtag et clarity indéfinis, 0 page_view', async () => {
    saveConsent(true, true);
    window.history.replaceState(null, '', url);
    renderSite();
    await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
    await settle();
    expectNothing();
  });

  test('bandeau accepté SUR la page : 0 script, gtag et clarity indéfinis, 0 page_view', async () => {
    window.history.replaceState(null, '', url);
    renderSite();
    fireEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
    await settle();
    expectNothing();
  });
});

test('référent de même origine /suivi/x : rien sur /artworks/aube', async () => {
  saveConsent(true, true);
  window.history.replaceState(null, '', '/artworks/aube');
  setReferrer(`${window.location.origin}/suivi/x`);
  renderSite();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await settle();
  expectNothing();
});

test('page normale avec consentement : GA et Clarity chargés, page_view /artworks/aube une fois', async () => {
  saveConsent(true, false);
  window.history.replaceState(null, '', '/artworks/aube');
  renderSite();
  await waitFor(() => expect(scripts()).toHaveLength(2));
  await settle();
  expect(scripts()).toEqual([
    `https://www.googletagmanager.com/gtag/js?id=${GA}`,
    `https://www.clarity.ms/tag/${CLARITY}`,
  ]);
  expect(typeof window.gtag).toBe('function');
  expect(typeof window.clarity).toBe('function');
  expect(gaEvents('page_view')).toEqual([['event', 'page_view', expect.objectContaining({ page_path: '/artworks/aube' })]]);
});

test('page normale sans consentement : rien', async () => {
  window.history.replaceState(null, '', '/artworks/aube');
  renderSite();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  await settle();
  expectNothing();
});

test('page normale, statistiques refusées : rien', async () => {
  saveConsent(false, false);
  window.history.replaceState(null, '', '/artworks/aube');
  renderSite();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await settle();
  expectNothing();
});

test('confirmation : rien tant que l’adresse porte le jeton ; après le nettoyage, GA et Clarity chargés, purchase une fois sur adresse propre', async () => {
  saveConsent(true, false);
  // Adresse de la page au moment de CHAQUE appel gtag (window.gtag enveloppé dès sa création par ga.js).
  const hrefs = [];
  let real;
  Object.defineProperty(window, 'gtag', {
    configurable: true,
    get: () => real,
    set: (v) => { real = function gtag(...args) { hrefs.push(window.location.href); return v(...args); }; },
  });
  trackOrder.mockResolvedValue({ data: { number: 'MA-1', status: 'confirmee', total: 250, firstName: 'Prenomtemoin', items: [{ slug: 'aube' }] } });
  window.history.replaceState(null, '', '/commande/merci?jeton=jt-a1&commande=MA-1');
  renderSite();
  await waitFor(() => expect(gaEvents('purchase')).toHaveLength(1));
  await settle();
  expect(window.location.search).toBe('');
  expect(scripts()).toHaveLength(2);
  expect(hrefs.length).toBeGreaterThan(2);
  expect(hrefs.filter((h) => h.includes('jt-a1'))).toEqual([]);
  expect(gaEvents('purchase')).toEqual([['event', 'purchase', expect.objectContaining({ value: 250, currency: 'EUR' })]]);
  expect(gaEvents('page_view')).toEqual([['event', 'page_view', expect.objectContaining({ page_path: '/commande/merci' })]]);
  expect(JSON.stringify(gaCalls())).not.toContain('jt-a1');
  delete window.gtag;
});

test('adresse nettoyée APRÈS l’application du choix : GA et Clarity se chargent alors, page_view une fois, sans jeton', async () => {
  saveConsent(true, false);
  window.history.replaceState(null, '', '/artworks/aube?jeton=abc');
  renderSite();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await settle();
  expectNothing();   // adresse privée : refusé
  fireEvent.click(screen.getByRole('button', { name: 'nettoyer' }));
  await waitFor(() => expect(scripts()).toHaveLength(2));
  await settle();
  expect(window.location.search).toBe('');
  expect(gaEvents('page_view')).toEqual([['event', 'page_view', expect.objectContaining({ page_path: '/artworks/aube' })]]);
  expect(JSON.stringify(gaCalls())).not.toContain('jeton');
});
