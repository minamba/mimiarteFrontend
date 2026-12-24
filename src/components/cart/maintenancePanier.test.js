import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ArtworkPage from '../artwork/ArtworkPage';
import CartPage from './CartPage';
import CheckoutPage from '../checkout/CheckoutPage';
import { TestPaymentPage } from '../checkout/CheckoutResultPages';
import ArtworkGrid from '../showcase/ArtworkGrid';
import CollectionPage from '../CollectionPage';
import { toArtwork } from '../../lib/content/exhibitions';
import { canAddToCart, setSiteMode } from '../../lib/hooks/useSiteMode';
import { isPaymentMaintenance } from '../../lib/api/errors';
import { MESSAGE_COMMANDE_INDISPONIBLE } from '../../lib/checkout/commandeDisponible';
import { createCheckout, quoteCart, trackOrder, confirmTestPayment } from '../../lib/api/orderApi';
import { addToCart } from '../../lib/actions/cartActions';

const CART_ADD = addToCart({}).type;

// Règle de Min's (18/12/2026) : en maintenance, « Ajouter au panier » reste ACTIF, le paiement est bloqué
// (bouton grisé + message clair) ; « À partir de » = fromPrice calculé par le serveur, jamais le prix de base.

jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: jest.fn(() => new Promise(() => {})) }));
jest.mock('../../lib/api/orderApi', () => ({
  ...jest.requireActual('../../lib/api/orderApi'),
  quoteCart: jest.fn(), trackOrder: jest.fn(), confirmTestPayment: jest.fn(), createCheckout: jest.fn(),
}));
// Même objet à chaque rendu (sinon l'effet [offer] de la fiche boucle). mockIndispo : offre avec orderAvailable: false.
let mockIndispo = false;
let mockFerme;
jest.mock('../../lib/hooks/useArtworkOffer', () => { const value = {
  offer: {
    supports: [{ code: 'toile', label: 'Toile', sizes: [{ code: '40x30', widthCm: 40, heightCm: 30, matAllowed: false }],
      frames: [{ code: 'aucun', label: 'Sans cadre' }], mats: [] }],
    prices: [{ support: 'toile', size: '40x30', frame: 'aucun', mat: null, price: 109 }],
    reference: { support: 'toile', size: '40x30', frame: 'aucun', mat: null, price: 109 },
  },
  loading: false,
  error: null,
}; return () => (mockIndispo ? (mockFerme ??= { ...value, offer: { ...value.offer, orderAvailable: false } }) : value); });
jest.mock('../exhibition/SituationView', () => ({
  ModelRoom: () => null, ROOMS: [{ id: 'salon' }], WALLS: [{}], dimensionsFor: () => ({ w: 40, h: 30 }), matCm: () => 0,
}));
jest.mock('../reviews/ArtworkReviews', () => ({
  __esModule: true, default: () => null, RatingSummaryLink: () => null, useArtworkReviews: () => null,
}));
jest.mock('../ZoomViewer', () => () => null);

const MAINTENANCE = { mode: 'maintenance', message: 'Nouvelle collection en préparation.', canBuy: false };
const OPEN = { mode: 'ouvert', canBuy: true };

const confluence = {
  id: 7, slug: 'confluence', title: 'Confluence', collectionId: 1, collectionSlug: 'confluences', imagePath: '/m/c.jpg',
  imageWidth: 4000, imageHeight: 3000, isPublished: true, price: 139, fromPrice: 109,
};
const cartItem = { key: 'confluence|toile|40x30|aucun|', artworkId: 7, slug: 'confluence', title: 'Confluence', quantity: 1,
  options: { support: 'toile', size: '40x30', frame: 'aucun', mat: null }, unitPrice: 109 };

const makeStore = (extra = {}) => {
  const actions = [];
  const base = {
    auth: { accessToken: 't', user: { roles: ['Admin'] } },
    artwork: { items: [confluence], loaded: true, loading: false },
    collection: { items: [{ id: 1, slug: 'confluences', name: 'Confluences', fromPrice: 69 }], loaded: true, loading: false },
    cart: { items: [cartItem] },
    account: { loaded: true, loading: false, data: null },
    favorites: { ids: [] },
    ...extra,
  };
  const store = createStore((state = base, action) => { actions.push(action); return state; });
  store.actions = actions;
  return store;
};

const renderAt = (path, route, element, store = makeStore()) => render(
  <Provider store={store}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>
  </Provider>,
);

const quote = (mode) => ({
  data: {
    lines: [{ index: 0, available: true, artworkId: 7, slug: 'confluence', title: 'Confluence', quantity: 1, unitPrice: 109, lineTotal: 109,
      sizeLabel: '40 × 30 cm', finishLabel: 'Toile · Sans cadre' }],
    subtotal: 109, shipping: 0, total: 109, currency: 'EUR', freeShipping: true, vatNotice: 'Prix TTC',
    canBuy: mode === 'ouvert', siteMode: mode, paymentMode: 'stripe', shippingCountries: ['FR'], maxQuantity: 10,
  },
});

const PAYMENT_TEXT = /Paiement indisponible pendant la maintenance du site/;

beforeEach(() => { jest.clearAllMocks(); mockIndispo = false; });

// ------------------------------------------------------------------ règles

test('canAddToCart : toujours vrai en maintenance, faux en vacances, vrai ouvert', () => {
  expect(canAddToCart(MAINTENANCE)).toBe(true);
  expect(canAddToCart({ mode: 'vacances', canBuy: false })).toBe(false);
  expect(canAddToCart(OPEN)).toBe(true);
});

test('isPaymentMaintenance reconnaît la réponse 409 du serveur', () => {
  expect(isPaymentMaintenance({ response: { status: 409, data: { code: 'PAIEMENT_MAINTENANCE', message: 'x' } } })).toBe(true);
  expect(isPaymentMaintenance({ response: { status: 409, data: { message: 'x' } } })).toBe(false);
});

// ------------------------------------------------------------------ fiche œuvre

test('maintenance : « Ajouter au panier » reste actif et ajoute au panier, avec le message sur le paiement', () => {
  setSiteMode(MAINTENANCE);
  const store = makeStore();
  renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />, store);

  const button = screen.getByRole('button', { name: /Ajouter au panier/ });
  expect(button).toBeEnabled();
  expect(screen.getByText(PAYMENT_TEXT)).toBeInTheDocument();
  fireEvent.click(button);
  expect(store.actions.filter((a) => a.type === CART_ADD).map((a) => a.payload.item.artworkId)).toEqual([7]);
  expect(screen.getByText(/Ajouté à votre panier/)).toBeInTheDocument();
});

test('vacances : « Ajouter au panier » reste grisé (comportement inchangé)', () => {
  setSiteMode({ mode: 'vacances', canBuy: false });
  renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />);
  expect(screen.getByRole('button', { name: /Ajouter au panier/ })).toBeDisabled();
});

// ------------------------------------------------------------------ panier et paiement

test('maintenance : panier visible, « Passer commande » grisé avec un message clair', async () => {
  setSiteMode(MAINTENANCE);
  quoteCart.mockResolvedValue(quote('maintenance'));
  renderAt('/cart', '/cart', <CartPage />);
  expect(await screen.findByText(PAYMENT_TEXT)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Passer commande/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Retirer un exemplaire' })).toBeInTheDocument();   // le panier reste utilisable
});

test('ouvert : « Passer commande » actif (inchangé)', async () => {
  setSiteMode(OPEN);
  quoteCart.mockResolvedValue(quote('ouvert'));
  renderAt('/cart', '/cart', <CartPage />);
  await waitFor(() => expect(screen.getByRole('button', { name: /Passer commande/ })).toBeEnabled());
  expect(screen.queryByText(PAYMENT_TEXT)).not.toBeInTheDocument();
});

test('maintenance : page de commande, bouton « Payer » grisé avec le message', async () => {
  setSiteMode(MAINTENANCE);
  quoteCart.mockResolvedValue(quote('maintenance'));
  renderAt('/commande', '/commande', <CheckoutPage />);
  expect(await screen.findByText(PAYMENT_TEXT)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Payer/ })).toBeDisabled();
});

test('maintenance : paiement de test grisé, et le refus du serveur est affiché traduit', async () => {
  setSiteMode(MAINTENANCE);
  trackOrder.mockResolvedValue({ data: { number: 'MA-1', total: 109 } });
  confirmTestPayment.mockRejectedValue({ response: { status: 409, data: { code: 'PAIEMENT_MAINTENANCE', message: 'brut' } } });
  renderAt('/commande/paiement-test?commande=MA-1&jeton=j', '/commande/paiement-test', <TestPaymentPage />);
  expect(screen.getByRole('button', { name: /Simuler un paiement réussi/ })).toBeDisabled();
  expect(screen.getByText(PAYMENT_TEXT)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Abandonner le paiement/ }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(PAYMENT_TEXT));
});

// ------------------------------------------------------------------ prix indisponibles (Min's, 24/12/2026)

const PRIX_INDISPONIBLES = { response: { status: 503, data: { code: 'PRIX_INDISPONIBLES', message: 'brut du serveur' } } };

test('fiche : orderAvailable false → message, « Ajouter au panier » désactivé, prix toujours affiché', () => {
  setSiteMode(OPEN);
  mockIndispo = true;
  const store = makeStore();
  renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />, store);
  expect(screen.getByText(MESSAGE_COMMANDE_INDISPONIBLE)).toBeInTheDocument();
  const button = screen.getByRole('button', { name: /Ajouter au panier/ });
  expect(button).toBeDisabled();
  expect(button).toHaveTextContent(/109/);
  fireEvent.click(button);
  expect(store.actions.filter((a) => a.type === CART_ADD)).toEqual([]);
});

test('fiche : orderAvailable absent (ancienne API) → bouton actif, aucun message', () => {
  setSiteMode(OPEN);
  renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />);
  expect(screen.getByRole('button', { name: /Ajouter au panier/ })).toBeEnabled();
  expect(screen.queryByText(MESSAGE_COMMANDE_INDISPONIBLE)).not.toBeInTheDocument();
});

test('panier : devis 503 → message seul, « Passer commande » désactivé ; un nouveau devis réussi le rend actif', async () => {
  setSiteMode(OPEN);
  quoteCart.mockRejectedValue(PRIX_INDISPONIBLES);
  const store = createStore((state = makeStore().getState(), a) => (a.type === 'TEST_QUANTITE'
    ? { ...state, cart: { items: [{ ...cartItem, quantity: 2 }] } } : state));
  renderAt('/cart', '/cart', <CartPage />, store);
  expect(await screen.findByText(MESSAGE_COMMANDE_INDISPONIBLE)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Passer commande/ })).toBeDisabled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();   // pas d'autre message d'erreur

  quoteCart.mockResolvedValue(quote('ouvert'));
  act(() => { store.dispatch({ type: 'TEST_QUANTITE' }); });
  await waitFor(() => expect(screen.getByRole('button', { name: /Passer commande/ })).toBeEnabled());
  expect(screen.queryByText(MESSAGE_COMMANDE_INDISPONIBLE)).not.toBeInTheDocument();
});

test('panier : une autre erreur du devis garde son message d’erreur', async () => {
  setSiteMode(OPEN);
  quoteCart.mockRejectedValue({ response: { status: 500, data: {} } });
  renderAt('/cart', '/cart', <CartPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/Le serveur a rencontré une erreur/);
  expect(screen.queryByText(MESSAGE_COMMANDE_INDISPONIBLE)).not.toBeInTheDocument();
});

test('paiement : devis 503 → message, « Payer » désactivé, aucune commande envoyée', async () => {
  setSiteMode(OPEN);
  quoteCart.mockRejectedValue(PRIX_INDISPONIBLES);
  renderAt('/commande', '/commande', <CheckoutPage />);
  expect(await screen.findByText(MESSAGE_COMMANDE_INDISPONIBLE)).toBeInTheDocument();
  const button = screen.getByRole('button', { name: /Payer/ });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(createCheckout).not.toHaveBeenCalled();
});

// ------------------------------------------------------------------ « À partir de »

test('carte : « À partir de » = fromPrice du serveur (109 €), jamais le prix de base (139 €)', () => {
  setSiteMode(OPEN);
  render(<MemoryRouter><ArtworkGrid works={[toArtwork(confluence)]} /></MemoryRouter>);
  expect(screen.getByText(/À partir de/)).toHaveTextContent(/109/);
  expect(screen.queryByText(/139/)).not.toBeInTheDocument();
});

test('carte : sans fromPrice (rien de vendable), aucun « À partir de »', () => {
  render(<MemoryRouter><ArtworkGrid works={[toArtwork({ ...confluence, fromPrice: null })]} /></MemoryRouter>);
  expect(screen.queryByText(/À partir de/)).not.toBeInTheDocument();
});

test('page collection : pas de prix dans l’en-tête, « À partir de » sur les cartes des œuvres', () => {
  setSiteMode(OPEN);
  renderAt('/collections/confluences', '/collections/:slug', <CollectionPage />);
  const froms = screen.getAllByText(/À partir de/).map((n) => n.textContent);
  expect(froms.some((x) => /69/.test(x))).toBe(false);   // en-tête : plus de prix (choix de l'artiste)
  expect(froms.some((x) => /109/.test(x))).toBe(true);   // carte de Confluence
  expect(froms.some((x) => /139/.test(x))).toBe(false);
});
