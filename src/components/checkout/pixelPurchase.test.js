import { render, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { CheckoutDonePage } from './CheckoutResultPages';
import { trackOrder } from '../../lib/api/orderApi';
import { loadPixel, resetPixel } from '../../lib/analytics/pixel';
import { resetTracker } from '../../lib/analytics/tracker';

// Confirmation payée : Purchase du pixel Meta avec {eventID: numéro de commande}, une seule fois, sans donnée personnelle.
jest.mock('../../lib/api/orderApi', () => ({ ...jest.requireActual('../../lib/api/orderApi'), trackOrder: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../orders/OrderTracking', () => () => null);

const ID = '1234567890123';
const order = {
  number: 'MA-2026-0042', status: 'confirmee', total: 249.999, firstName: 'Camille', lastName: 'Essai',
  email: 'camille@example.com', phone: '+33612345678', shipping: { line1: '12 rue des Arts', city: 'Paris', postalCode: '75011' },
  items: [{ slug: 'aube', title: 'Aube', quantity: 1 }, { slug: 'dunes-d-or', title: 'Dunes d’or', quantity: 2 }],
};
const purchases = () => (window.fbq?.queue ?? []).map((a) => Array.from(a)).filter((c) => c[0] === 'track' && c[1] === 'Purchase');
const renderDone = () => render(
  <Provider store={createStore(rootReducer)}>
    <MemoryRouter initialEntries={['/checkout/termine?jeton=abc&commande=MA-2026-0042']}><CheckoutDonePage /></MemoryRouter>
  </Provider>,
);

beforeEach(() => {
  resetPixel();
  resetTracker();
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete window.fbq;
  delete window._fbq;
  // eslint-disable-next-line testing-library/no-node-access
  document.querySelectorAll('script[src*="facebook.net"]').forEach((s) => s.remove());
  navigator.sendBeacon = jest.fn(() => true);
  window.history.replaceState({}, '', '/checkout/termine');
  trackOrder.mockReset();
  trackOrder.mockResolvedValue({ data: order });
});

test('Purchase : eventID = numéro de commande, content_ids des œuvres, value arrondi, EUR, une seule fois', async () => {
  loadPixel(ID, { marketing: true });
  const first = renderDone();
  await waitFor(() => expect(purchases()).toHaveLength(1));
  expect(purchases()[0]).toEqual(['track', 'Purchase',
    { content_ids: ['aube', 'dunes-d-or'], content_type: 'product', value: 250, currency: 'EUR' }, { eventID: 'MA-2026-0042' }]);
  first.unmount();
  renderDone();   // rechargement de la page : la garde sessionStorage existante évite le doublon
  await waitFor(() => expect(trackOrder).toHaveBeenCalledTimes(2));
  await new Promise((r) => setTimeout(r, 30));
  expect(purchases()).toHaveLength(1);
  const text = JSON.stringify(window.fbq.queue.map((a) => Array.from(a)));
  ['Camille', 'Essai', 'camille@example.com', '33612345678', 'rue des Arts', 'Paris', '75011'].forEach((s) => expect(text).not.toContain(s));
});

test('sans consentement marketing : aucun pixel à la confirmation', async () => {
  renderDone();
  await waitFor(() => expect(navigator.sendBeacon).toHaveBeenCalled());   // la mesure maison part
  expect(window.fbq).toBeUndefined();
  // eslint-disable-next-line testing-library/no-node-access
  expect(document.querySelectorAll('script[src*="facebook.net"]')).toHaveLength(0);
});
