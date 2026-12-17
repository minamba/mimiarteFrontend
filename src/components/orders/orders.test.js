import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { combineReducers, legacy_createStore as createStore } from 'redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import cartReducer from '../../lib/reducers/cartReducer';
import { addToCart } from '../../lib/actions/cartActions';
import { quoteCart, trackOrder } from '../../lib/api/orderApi';
import { getSiteMode } from '../../lib/api/siteModeApi';
import CartPage from '../cart/CartPage';
import TrackOrderPage from './TrackOrderPage';

jest.mock('../../lib/api/orderApi', () => ({
  ...jest.requireActual('../../lib/api/orderApi'),
  quoteCart: jest.fn(),
  trackOrder: jest.fn(),
}));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: jest.fn() }));

const item = { artworkId: 7, slug: 'le-grand-calme', title: 'Le grand calme', image: null, collection: 'Horizons',
  options: { support: 'papier', size: '90x60', frame: 'noir', mat: null }, summary: 'Tirage · 60 × 90 cm · Noir', unitPrice: 1 };

const quote = (overrides = {}) => ({
  lines: [{ index: 0, available: true, error: null, artworkId: 7, slug: 'le-grand-calme', title: 'Le grand calme', image: null,
    collection: 'Horizons', sizeLabel: '60 × 90 cm', finishLabel: 'Tirage d’art encadré · Cadre noir', quantity: 2, unitPrice: 329, lineTotal: 658 }],
  subtotal: 658, shipping: 0, total: 658, currency: 'EUR', vatFranchise: true, vatNotice: 'TVA non applicable, art. 293 B du CGI',
  canBuy: true, siteMode: 'ouvert', paymentMode: 'test', shippingCountries: ['FR'], maxQuantity: 10, ...overrides,
});

const renderCart = (store) => render(
  <Provider store={store}>
    <MemoryRouter initialEntries={['/cart']}>
      <Routes>
        <Route path="/cart" element={<CartPage />} />
        <Route path="/commande" element={<p>Page commande</p>} />
      </Routes>
    </MemoryRouter>
  </Provider>,
);

const newStore = () => {
  const store = createStore(combineReducers({ cart: cartReducer }), { cart: { items: [] } });
  store.dispatch(addToCart(item, 2));
  return store;
};

beforeEach(() => {
  quoteCart.mockReset();
  trackOrder.mockReset();
  getSiteMode.mockReset();
  getSiteMode.mockResolvedValue({ data: { mode: 'ouvert', canBuy: true } });
});

test('panier : prix recalculés par le serveur (jamais celui gardé dans le navigateur), mention TVA, passer commande', async () => {
  quoteCart.mockResolvedValue({ data: quote() });
  renderCart(newStore());
  expect(await screen.findByText('Tirage d’art encadré · Cadre noir')).toBeInTheDocument();
  // 658 € viennent du serveur ; le prix « 1 € » gardé dans le panier n'est jamais affiché.
  expect(screen.getAllByText(/658/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/^1 €$/)).not.toBeInTheDocument();
  expect(screen.getByText('TVA non applicable, art. 293 B du CGI')).toBeInTheDocument();
  expect(quoteCart.mock.calls[0][0][0]).toMatchObject({ artworkId: 7, quantity: 2 });
  fireEvent.click(screen.getByRole('button', { name: 'Passer commande' }));
  expect(await screen.findByText('Page commande')).toBeInTheDocument();
});

test('panier : une œuvre plus disponible bloque la commande ; la quantité relance le calcul', async () => {
  quoteCart.mockResolvedValue({ data: quote({ lines: [{ index: 0, available: false, error: 'Cette finition n’est plus proposée.', quantity: 2 }], subtotal: 0, total: 0 }) });
  const store = newStore();
  renderCart(store);
  expect(await screen.findByText('Cette finition n’est plus proposée.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Passer commande' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Ajouter un exemplaire' }));
  expect(store.getState().cart.items[0].quantity).toBe(3);
  await waitFor(() => expect(quoteCart).toHaveBeenCalledTimes(2));
});

test('panier : boutique en vacances → message du mode et commande impossible', async () => {
  getSiteMode.mockResolvedValue({ data: { mode: 'vacances', canBuy: false, message: 'Nous rouvrons lundi.' } });
  // Le serveur dit lui aussi que l'achat est fermé (le mode du site est relu côté serveur).
  quoteCart.mockResolvedValue({ data: quote({ canBuy: false, siteMode: 'vacances', siteMessage: 'Nous rouvrons lundi.' }) });
  renderCart(newStore());
  expect(await screen.findByText(/Nous rouvrons lundi/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Passer commande' })).toBeDisabled();
});

const order = (status, extra = {}) => ({
  number: 'MA-2026-0042', status, createdAt: '2026-12-15T10:00:00Z', firstName: 'Camille', currency: 'EUR',
  items: [{ slug: 'le-grand-calme', title: 'Le grand calme', image: null, collection: 'Horizons', sizeLabel: '60 × 90 cm',
    finishLabel: 'Caisse américaine noire', quantity: 1, lineTotal: 329, size: '90x60', frame: 'noir' }],
  subtotal: 329, shipping: 0, total: 329, vatNotice: 'TVA non applicable, art. 293 B du CGI',
  tracking: { step: null, reachedStep: 0, parcel: null }, ...extra,
});

// Catalogue déjà chargé (vide) : le suivi affiche alors le titre enregistré dans la commande.
const renderTrack = () => render(
  <Provider store={createStore(combineReducers({ artwork: (s = { items: [], loaded: true }) => s }))}>
    <MemoryRouter initialEntries={['/suivi/jeton-de-test-tres-long-123456']}>
      <Routes><Route path="/suivi/:jeton" element={<TrackOrderPage />} /></Routes>
    </MemoryRouter>
  </Provider>,
);

test('suivi sans compte : carte « Ma commande », encart « Votre œuvre », étape actuelle', async () => {
  trackOrder.mockResolvedValue({ data: order('impression', { tracking: { step: 3, reachedStep: 3, parcel: null } }) });
  renderTrack();
  expect(await screen.findByRole('heading', { name: 'Ma commande' })).toBeInTheDocument();
  expect(screen.getByText('MA-2026-0042')).toBeInTheDocument();
  expect(screen.getByText('Caisse américaine noire')).toBeInTheDocument();
  expect(screen.getByText('60 × 90 cm')).toBeInTheDocument();
  expect(screen.getByText('Votre œuvre prend vie.')).toBeInTheDocument();

  const steps = within(screen.getByRole('list', { name: 'Étapes de votre commande' })).getAllByRole('listitem');
  expect(steps).toHaveLength(5);
  expect(steps[2]).toHaveTextContent('Impression et encadrementÉtape actuelle');
  expect(steps[2]).toHaveAttribute('aria-current', 'step');
  expect(steps[0]).toHaveClass('is-done');
  expect(steps[1]).toHaveClass('is-done');
  expect(steps[3]).toHaveClass('is-todo');
  expect(steps[4]).toHaveClass('is-todo');
  expect(screen.getAllByText('Étape actuelle')).toHaveLength(1);
  expect(screen.queryByText(/simuler/i)).not.toBeInTheDocument();   // jamais côté client
});

test('suivi : lien du colis à l’étape Expédition', async () => {
  trackOrder.mockResolvedValue({ data: order('expediee', { tracking: { step: 4, reachedStep: 4, parcel: { carrier: 'DHL', number: 'JD1', url: 'https://dhl.example/JD1' } } }) });
  renderTrack();
  expect(await screen.findByRole('link', { name: /Suivre mon colis chez/ })).toHaveAttribute('href', 'https://dhl.example/JD1');
});

test('suivi : lien invalide', async () => {
  trackOrder.mockRejectedValue({ response: { status: 404, data: {} } });
  renderTrack();
  expect(await screen.findByText(/lien de suivi n’est pas valide/)).toBeInTheDocument();
});
